import { RoleCode } from "@prisma/client";
import { beforeEach, describe, expect, it } from "vitest";
import { clearRateLimitBuckets } from "@/lib/auth/rate-limit";
import { prisma } from "@/lib/db/prisma";
import type { AuthContext } from "@/modules/auth/types";
import {
  getAuthorizedFileContent,
  uploadPrivateFile,
} from "@/server/services/file.service";
import {
  cancelCustomerRequest,
  createProductRequest,
  extendRequestDeadline,
  getAuthorizedRequestDetail,
  getCustomerRequests,
  submitDraftRequest,
} from "@/server/services/request.service";

const VALID_PNG_HEADER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
]);

describe("Dynamic Requests & Private File Access (Integration)", () => {
  let customerA: AuthContext;
  let customerB: AuthContext;
  let adminAuth: AuthContext;
  let computerCategoryId: string;

  beforeEach(async () => {
    clearRateLimitBuckets();
    await prisma.productRequest.deleteMany({});
    await prisma.storedFile.deleteMany({});
    await prisma.user.deleteMany({
      where: { phone: { in: ["09127770001", "09127770002"] } },
    });

    const customerRole = await prisma.role.findUniqueOrThrow({
      where: { code: RoleCode.CUSTOMER },
    });

    const uA = await prisma.user.create({
      data: {
        phone: "09127770001",
        fullName: "مشتری اول",
        roles: { create: { roleId: customerRole.id } },
      },
    });
    const uB = await prisma.user.create({
      data: {
        phone: "09127770002",
        fullName: "مشتری دوم",
        roles: { create: { roleId: customerRole.id } },
      },
    });
    const admin = await prisma.user.findUniqueOrThrow({
      where: { phone: "09120000001" },
    });

    const customerPerms = [
      "requests.create",
      "requests.read.own",
      "offers.read.own",
      "offers.select",
    ];

    customerA = {
      userId: uA.id,
      phone: uA.phone,
      fullName: uA.fullName,
      roles: [RoleCode.CUSTOMER],
      permissions: customerPerms,
      sessionId: "sess_a",
    };
    customerB = {
      userId: uB.id,
      phone: uB.phone,
      fullName: uB.fullName,
      roles: [RoleCode.CUSTOMER],
      permissions: customerPerms,
      sessionId: "sess_b",
    };
    adminAuth = {
      userId: admin.id,
      phone: admin.phone,
      fullName: admin.fullName,
      roles: [RoleCode.SUPER_ADMIN],
      permissions: [],
      sessionId: "sess_admin",
    };

    const cat = await prisma.category.findUniqueOrThrow({
      where: { slug: "computer-digital" },
    });
    computerCategoryId = cat.id;
  });

  it("uploads private file with magic-byte verification and prevents IDOR download", async () => {
    await expect(
      uploadPrivateFile({
        auth: customerA,
        fileName: "fake.png",
        mimeType: "image/png",
        buffer: Buffer.from("not-a-real-png"),
      }),
    ).rejects.toThrow();

    const uploaded = await uploadPrivateFile({
      auth: customerA,
      fileName: "laptop.png",
      mimeType: "image/png",
      buffer: VALID_PNG_HEADER,
    });

    // Owner and staff can access
    const ownRead = await getAuthorizedFileContent(uploaded.id, customerA);
    expect(ownRead.buffer.equals(VALID_PNG_HEADER)).toBe(true);

    const adminRead = await getAuthorizedFileContent(uploaded.id, adminAuth);
    expect(adminRead.file.id).toBe(uploaded.id);

    // Another customer cannot access (IDOR protection)
    await expect(
      getAuthorizedFileContent(uploaded.id, customerB),
    ).rejects.toThrow(/اجازه/);
  });

  it("creates dynamic request, stores Rials, isolates customer data, and runs lifecycle", async () => {
    const uploaded = await uploadPrivateFile({
      auth: customerA,
      fileName: "ref.png",
      mimeType: "image/png",
      buffer: VALID_PNG_HEADER,
    });

    // Customer B cannot attach Customer A's private file
    await expect(
      createProductRequest(customerB, {
        title: "تست سرقت فایل",
        categoryId: computerCategoryId,
        quantity: 1,
        attributes: {
          condition_preference: "new",
          warranty_required: true,
        },
        attachmentFileIds: [uploaded.id],
      }),
    ).rejects.toThrow();

    // Customer A creates a draft request
    const draft = await createProductRequest(customerA, {
      title: "لپ‌تاپ مهندسی ایسوس",
      categoryId: computerCategoryId,
      quantity: 2,
      budgetMinToman: 40000000,
      budgetMaxToman: 55000000,
      priority: "QUALITY",
      deadlineType: "OPEN_ENDED",
      preferredDelivery: "SHIPPING",
      attributes: {
        brand: "ASUS",
        condition_preference: "new",
        warranty_required: true,
      },
      attachmentFileIds: [uploaded.id],
      submitImmediately: false,
    });

    expect(draft.status).toBe("DRAFT");
    expect(draft.budgetMinRial).toBe(400000000n);
    expect(draft.budgetMaxRial).toBe(550000000n);

    // Customer B cannot list or view Customer A's request
    const bList = await getCustomerRequests(customerB);
    expect(bList).toHaveLength(0);
    await expect(
      getAuthorizedRequestDetail(customerB, draft.id),
    ).rejects.toThrow();

    // Submit draft -> SUBMITTED
    const submitted = await submitDraftRequest(customerA, draft.id);
    expect(submitted.status).toBe("SUBMITTED");

    // Extend deadline to future date
    const futureDate = new Date(Date.now() + 7 * 86400 * 1000).toISOString();
    const extended = await extendRequestDeadline(customerA, draft.id, {
      deadlineAt: futureDate,
    });
    expect(extended.deadlineType).toBe("FIXED_DATE");

    // Cancel request
    const cancelled = await cancelCustomerRequest(
      customerA,
      draft.id,
      "انصراف تستی",
    );
    expect(cancelled.status).toBe("CANCELLED");

    const detail = await getAuthorizedRequestDetail(customerA, draft.id);
    expect(detail.attributeValues).toHaveLength(3);
    expect(detail.attachments).toHaveLength(1);
    expect(detail.statusHistory.length).toBeGreaterThanOrEqual(4);
  });
});
