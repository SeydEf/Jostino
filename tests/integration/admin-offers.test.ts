import {
  AttributeFieldType,
  OfferCondition,
  OfferPaymentMode,
  ProductRequestStatus,
  RoleCode,
} from "@prisma/client";
import { beforeEach, describe, expect, it } from "vitest";
import { clearRateLimitBuckets } from "@/lib/auth/rate-limit";
import { prisma } from "@/lib/db/prisma";
import type { AuthContext } from "@/modules/auth/types";
import {
  addInternalNote,
  assignRequestToSpecialist,
  listSpecialistsWithMetrics,
} from "@/server/services/admin-request.service";
import {
  createCategory,
  createCategoryAttribute,
} from "@/server/services/catalog.service";
import {
  createOfferForRequest,
  getCustomerOffersForRequest,
} from "@/server/services/offer.service";
import { createProductRequest } from "@/server/services/request.service";
import { toggleUserBan, updateUserRoles } from "@/server/services/user.service";

describe("Admin Management, Assignment, Multiple Offers & DTO Redaction (Integration)", () => {
  let customerAuth: AuthContext;
  let operatorAuth: AuthContext;
  let superAdminAuth: AuthContext;
  let computerCategoryId: string;

  beforeEach(async () => {
    clearRateLimitBuckets();
    await prisma.offer.deleteMany({});
    await prisma.productRequest.deleteMany({});
    await prisma.session.deleteMany({});
    await prisma.user.deleteMany({
      where: { phone: { in: ["09126660001", "09126660002"] } },
    });
    await prisma.category.deleteMany({
      where: { slug: "test-custom-cat" },
    });

    const [customerRole, operatorRole] = await Promise.all([
      prisma.role.findUniqueOrThrow({ where: { code: RoleCode.CUSTOMER } }),
      prisma.role.findUniqueOrThrow({
        where: { code: RoleCode.OPERATOR },
        include: { permissions: { include: { permission: true } } },
      }),
    ]);

    const customer = await prisma.user.create({
      data: {
        phone: "09126660001",
        fullName: "مشتری تست فاز۳",
        roles: { create: { roleId: customerRole.id } },
      },
    });
    const operator = await prisma.user.create({
      data: {
        phone: "09126660002",
        fullName: "کارشناس تأمین",
        roles: { create: { roleId: operatorRole.id } },
      },
    });
    const superAdmin = await prisma.user.findUniqueOrThrow({
      where: { phone: "09120000001" },
    });

    customerAuth = {
      userId: customer.id,
      phone: customer.phone,
      fullName: customer.fullName,
      roles: [RoleCode.CUSTOMER],
      permissions: ["requests.create", "requests.read.own", "offers.read.own"],
      sessionId: "sess_cust",
    };

    operatorAuth = {
      userId: operator.id,
      phone: operator.phone,
      fullName: operator.fullName,
      roles: [RoleCode.OPERATOR],
      permissions: operatorRole.permissions.map((p) => p.permission.code),
      sessionId: "sess_op",
    };

    superAdminAuth = {
      userId: superAdmin.id,
      phone: superAdmin.phone,
      fullName: superAdmin.fullName,
      roles: [RoleCode.SUPER_ADMIN],
      permissions: [],
      sessionId: "sess_sa",
    };

    const cat = await prisma.category.findUniqueOrThrow({
      where: { slug: "computer-digital" },
    });
    computerCategoryId = cat.id;
  });

  it("allows admin catalog creation and dynamic attribute definition", async () => {
    const newCat = await createCategory(superAdminAuth, {
      name: "تجهیزات آزمایشگاهی",
      slug: "test-custom-cat",
    });

    const attr = await createCategoryAttribute(superAdminAuth, {
      categoryId: newCat.id,
      key: "accuracy_class",
      title: "کلاس دقت",
      fieldType: AttributeFieldType.SELECT,
      isRequired: true,
      importanceWeight: 5,
      options: [
        { value: "class_a", label: "کلاس A" },
        { value: "class_b", label: "کلاس B" },
      ],
    });

    expect(attr.key).toBe("accuracy_class");
    await expect(
      createCategory(customerAuth, { name: "هک", slug: "hack" }),
    ).rejects.toThrow();
  });

  it("assigns request, adds multiple offers, calculates profit & match score, and redacts sensitive fields from customer", async () => {
    const req = await createProductRequest(customerAuth, {
      title: "مانیتور ۴K حرفه‌ای",
      categoryId: computerCategoryId,
      quantity: 1,
      budgetMaxToman: 30000000,
      priority: "QUALITY",
      attributes: {
        brand: "Dell",
        condition_preference: "new",
        warranty_required: true,
      },
      submitImmediately: true,
    });

    // Cannot assign to a non-staff customer
    await expect(
      assignRequestToSpecialist(superAdminAuth, req.id, {
        specialistId: customerAuth.userId,
      }),
    ).rejects.toThrow();

    // Assign to operator -> auto-moves SUBMITTED -> UNDER_REVIEW
    const assigned = await assignRequestToSpecialist(superAdminAuth, req.id, {
      specialistId: operatorAuth.userId,
    });
    expect(assigned.status).toBe(ProductRequestStatus.UNDER_REVIEW);

    await addInternalNote(operatorAuth, req.id, {
      content: "تأمین‌کننده مجتمع پایتخت موجودی دارد.",
    });

    const futureExpiry = new Date(Date.now() + 5 * 86400 * 1000).toISOString();

    // Offer 1: Original
    const offer1 = await createOfferForRequest(operatorAuth, req.id, {
      title: "مانیتور Dell U2723QE اورجینال",
      brand: "Dell",
      model: "U2723QE",
      condition: OfferCondition.NEW_ORIGINAL,
      warrantyInfo: "۱۸ ماه گارانتی شرکتی",
      purchasePriceToman: 24000000,
      ancillaryCostsToman: 500000,
      sellingPriceToman: 28000000,
      deliveryFeeToman: 250000,
      leadTimeDays: 3,
      expiresAt: futureExpiry,
      paymentMode: OfferPaymentMode.DEPOSIT_ALLOWED,
      depositPercent: 30,
      balanceDueDays: 7,
      attributeMatches: {
        brand: "EXACT",
        condition_preference: "EXACT",
        warranty_required: "EXACT",
      },
      publishImmediately: true,
    });

    // Profit = 28M - 24M - 0.5M = 3.5M Tomans = 35,000,000 Rials
    expect(offer1.estimatedProfitRial).toBe(35000000n);
    expect(offer1.matchScore).toBe(100);
    expect(offer1.depositAmountRial).toBeGreaterThan(0n);

    // Offer 2: Alternative added even after Offer 1 was sent
    const offer2 = await createOfferForRequest(operatorAuth, req.id, {
      title: "مانیتور LG 27UP850 جایگزین اقتصادی",
      brand: "LG",
      model: "27UP850",
      condition: OfferCondition.NEW_ALTERNATIVE,
      differenceNote: "برند LG به جای Dell با پنل مشابه",
      purchasePriceToman: 19000000,
      ancillaryCostsToman: 300000,
      sellingPriceToman: 22500000,
      deliveryFeeToman: 0,
      leadTimeDays: 2,
      expiresAt: futureExpiry,
      paymentMode: OfferPaymentMode.FULL_ONLY,
      attributeMatches: {
        brand: "MISMATCH",
        condition_preference: "EXACT",
        warranty_required: "EXACT",
      },
      publishImmediately: true,
    });

    expect(offer2.matchScore).toBeLessThan(100);

    // Customer view MUST NOT expose purchasePriceRial, ancillaryCostsRial, or estimatedProfitRial
    const customerOffers = await getCustomerOffersForRequest(
      customerAuth,
      req.id,
    );
    expect(customerOffers).toHaveLength(2);
    for (const co of customerOffers) {
      expect("purchasePriceRial" in co).toBe(false);
      expect("ancillaryCostsRial" in co).toBe(false);
      expect("estimatedProfitRial" in co).toBe(false);
    }

    const metrics = await listSpecialistsWithMetrics(superAdminAuth);
    const opMetrics = metrics.find((m) => m.id === operatorAuth.userId);
    expect(opMetrics?.totalAssigned).toBe(1);
  });

  it("enforces role permissions and revokes sessions when banning a user", async () => {
    await prisma.session.create({
      data: {
        userId: customerAuth.userId,
        tokenHash: "dummy_hash_ban_test",
        expiresAt: new Date(Date.now() + 86400 * 1000),
      },
    });

    // Operator does not have roles.manage permission
    await expect(
      updateUserRoles(operatorAuth, customerAuth.userId, {
        roleCodes: [RoleCode.ADMIN],
      }),
    ).rejects.toThrow();

    await toggleUserBan(superAdminAuth, customerAuth.userId, {
      isBanned: true,
      banReason: "مسدودسازی تستی",
    });

    const activeSessions = await prisma.session.count({
      where: { userId: customerAuth.userId, revokedAt: null },
    });
    expect(activeSessions).toBe(0);
  });
});
