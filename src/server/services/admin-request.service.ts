import {
  Prisma,
  ProductRequestStatus,
  PurchasePriority,
  RoleCode,
} from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/db/prisma";
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/lib/utils/errors";
import type { AuthContext } from "@/modules/auth/types";
import { assertValidRequestTransition } from "@/modules/requests/state-machine";
import { requirePermission } from "@/server/policies/rbac";
import { recordAuditLog } from "@/server/services/audit.service";

export interface AdminRequestFilters {
  search?: string;
  categoryId?: string;
  status?: ProductRequestStatus;
  assignedToId?: string;
  dateFrom?: string;
  dateTo?: string;
  sortBy?: "newest" | "priority" | "deadline";
}

const PRIORITY_RANK: Record<PurchasePriority, number> = {
  BEST_AVAILABLE: 4,
  QUALITY: 3,
  BALANCED: 2,
  ECONOMIC: 1,
};

export async function listAdminRequests(
  auth: AuthContext,
  filters: AdminRequestFilters = {},
) {
  requirePermission(auth, "requests.read.all");

  const where: Prisma.ProductRequestWhereInput = {};

  if (filters.status) {
    where.status = filters.status;
  }
  if (filters.categoryId) {
    where.categoryId = filters.categoryId;
  }
  if (filters.assignedToId) {
    where.assignedToId = filters.assignedToId;
  }
  if (filters.dateFrom || filters.dateTo) {
    where.createdAt = {
      ...(filters.dateFrom ? { gte: new Date(filters.dateFrom) } : {}),
      ...(filters.dateTo ? { lte: new Date(filters.dateTo) } : {}),
    };
  }
  if (filters.search?.trim()) {
    const q = filters.search.trim();
    where.OR = [
      { title: { contains: q, mode: "insensitive" } },
      { requestCode: { contains: q, mode: "insensitive" } },
      { user: { phone: { contains: q } } },
      { user: { fullName: { contains: q, mode: "insensitive" } } },
    ];
  }

  const rows = await prisma.productRequest.findMany({
    where,
    orderBy:
      filters.sortBy === "deadline"
        ? [{ deadlineAt: "asc" }, { createdAt: "desc" }]
        : { createdAt: "desc" },
    include: {
      user: { select: { id: true, phone: true, fullName: true } },
      category: { select: { id: true, name: true } },
      subcategory: { select: { id: true, name: true } },
      assignedTo: { select: { id: true, phone: true, fullName: true } },
      _count: { select: { offers: true } },
    },
  });

  if (filters.sortBy === "priority") {
    return rows.sort(
      (a, b) =>
        PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority] ||
        b.createdAt.getTime() - a.createdAt.getTime(),
    );
  }

  return rows;
}

export async function getAdminRequestDetail(
  auth: AuthContext,
  requestId: string,
) {
  requirePermission(auth, "requests.read.all");

  const detail = await prisma.productRequest.findUnique({
    where: { id: requestId },
    include: {
      user: { select: { id: true, phone: true, fullName: true, email: true } },
      category: { select: { id: true, name: true } },
      subcategory: { select: { id: true, name: true } },
      assignedTo: { select: { id: true, phone: true, fullName: true } },
      attributeValues: {
        include: {
          attribute: {
            include: {
              options: {
                where: { isActive: true },
                orderBy: { displayOrder: "asc" },
              },
            },
          },
        },
        orderBy: { attribute: { displayOrder: "asc" } },
      },
      attachments: {
        include: {
          file: {
            select: {
              id: true,
              originalName: true,
              mimeType: true,
              sizeBytes: true,
            },
          },
        },
        orderBy: { displayOrder: "asc" },
      },
      assignments: {
        orderBy: { assignedAt: "desc" },
        include: {
          specialist: { select: { id: true, fullName: true, phone: true } },
          assignedBy: { select: { id: true, fullName: true, phone: true } },
        },
      },
      statusHistory: {
        orderBy: { createdAt: "desc" },
        include: {
          changedBy: { select: { id: true, fullName: true, phone: true } },
        },
      },
      internalNotes: {
        orderBy: { createdAt: "desc" },
        include: {
          author: { select: { id: true, fullName: true, phone: true } },
        },
      },
      offers: {
        orderBy: { createdAt: "desc" },
        include: {
          items: { orderBy: { displayOrder: "asc" } },
          attachments: {
            include: {
              file: {
                select: { id: true, originalName: true, mimeType: true },
              },
            },
          },
          createdBy: { select: { id: true, fullName: true, phone: true } },
        },
      },
    },
  });

  if (!detail) {
    throw new NotFoundError("درخواست موردنظر یافت نشد.");
  }

  return detail;
}

const assignSchema = z.object({
  specialistId: z.string().min(1, "انتخاب کارشناس الزامی است."),
  note: z.string().trim().max(400).optional(),
});

export async function assignRequestToSpecialist(
  auth: AuthContext,
  requestId: string,
  rawInput: unknown,
) {
  requirePermission(auth, "requests.assign");
  const input = assignSchema.parse(rawInput);

  const [request, specialist] = await Promise.all([
    prisma.productRequest.findUnique({
      where: { id: requestId },
      select: { id: true, status: true, assignedToId: true },
    }),
    prisma.user.findUnique({
      where: { id: input.specialistId },
      include: { roles: { include: { role: true } } },
    }),
  ]);

  if (!request) {
    throw new NotFoundError("درخواست یافت نشد.");
  }
  if (!specialist || !specialist.isActive || specialist.isBanned) {
    throw new ValidationError("کارشناس انتخاب‌شده فعال نیست.");
  }

  const isEligibleSpecialist = specialist.roles.some((ur) =>
    (
      [
        RoleCode.OPERATOR,
        RoleCode.ADMIN,
        RoleCode.SUPER_ADMIN,
      ] as RoleCode[]
    ).includes(ur.role.code),
  );
  if (!isEligibleSpecialist) {
    throw new ForbiddenError("کاربر انتخاب‌شده نقش کارشناس یا مدیر ندارد.");
  }

  const now = new Date();
  const shouldMoveToReview = request.status === ProductRequestStatus.SUBMITTED;

  return prisma.$transaction(async (tx) => {
    await tx.requestAssignment.updateMany({
      where: { requestId, isActive: true },
      data: { isActive: false, unassignedAt: now },
    });

    await tx.requestAssignment.create({
      data: {
        requestId,
        specialistId: specialist.id,
        assignedById: auth.userId,
        note: input.note ?? null,
        isActive: true,
      },
    });

    const updated = await tx.productRequest.update({
      where: { id: requestId },
      data: {
        assignedToId: specialist.id,
        ...(shouldMoveToReview
          ? { status: ProductRequestStatus.UNDER_REVIEW }
          : {}),
      },
    });

    if (shouldMoveToReview) {
      await tx.requestStatusHistory.create({
        data: {
          requestId,
          fromStatus: request.status,
          toStatus: ProductRequestStatus.UNDER_REVIEW,
          changedById: auth.userId,
          reason: `تخصیص درخواست به ${specialist.fullName ?? specialist.phone}`,
        },
      });
    }

    await recordAuditLog(
      {
        actorId: auth.userId,
        action: "request.assigned",
        entityType: "ProductRequest",
        entityId: requestId,
        beforeJson: { assignedToId: request.assignedToId },
        afterJson: { assignedToId: specialist.id },
      },
      tx,
    );

    return updated;
  });
}

const adminStatusSchema = z.object({
  toStatus: z.nativeEnum(ProductRequestStatus),
  reason: z.string().trim().max(500).optional(),
});

export async function adminTransitionRequestStatus(
  auth: AuthContext,
  requestId: string,
  rawInput: unknown,
) {
  requirePermission(auth, "requests.manage");
  const input = adminStatusSchema.parse(rawInput);

  const request = await prisma.productRequest.findUnique({
    where: { id: requestId },
    select: { id: true, status: true },
  });
  if (!request) {
    throw new NotFoundError("درخواست یافت نشد.");
  }

  if (
    input.toStatus === ProductRequestStatus.NEEDS_INFORMATION &&
    (!input.reason || input.reason.trim().length < 3)
  ) {
    throw new ValidationError(
      "برای درخواست اطلاعات تکمیلی، نوشتن پیام یا توضیح برای مشتری الزامی است.",
    );
  }

  assertValidRequestTransition(request.status, input.toStatus);

  const isTerminal = (
    [
      ProductRequestStatus.CLOSED,
      ProductRequestStatus.CANCELLED,
      ProductRequestStatus.UNSUCCESSFUL,
    ] as ProductRequestStatus[]
  ).includes(input.toStatus);

  return prisma.$transaction(async (tx) => {
    const updated = await tx.productRequest.update({
      where: { id: requestId },
      data: {
        status: input.toStatus,
        ...(isTerminal ? { closedAt: new Date() } : {}),
      },
    });

    await tx.requestStatusHistory.create({
      data: {
        requestId,
        fromStatus: request.status,
        toStatus: input.toStatus,
        changedById: auth.userId,
        reason: input.reason ?? null,
      },
    });

    await recordAuditLog(
      {
        actorId: auth.userId,
        action: "request.status_changed_by_staff",
        entityType: "ProductRequest",
        entityId: requestId,
        beforeJson: { status: request.status },
        afterJson: { status: input.toStatus, reason: input.reason ?? null },
      },
      tx,
    );

    return updated;
  });
}

const internalNoteSchema = z.object({
  content: z
    .string({ required_error: "متن یادداشت الزامی است." })
    .trim()
    .min(2, "متن یادداشت خیلی کوتاه است.")
    .max(3000),
});

export async function addInternalNote(
  auth: AuthContext,
  requestId: string,
  rawInput: unknown,
) {
  requirePermission(auth, "requests.manage");
  const input = internalNoteSchema.parse(rawInput);

  const exists = await prisma.productRequest.findUnique({
    where: { id: requestId },
    select: { id: true },
  });
  if (!exists) {
    throw new NotFoundError("درخواست یافت نشد.");
  }

  const note = await prisma.internalNote.create({
    data: {
      requestId,
      authorId: auth.userId,
      content: input.content,
    },
    include: {
      author: { select: { id: true, fullName: true, phone: true } },
    },
  });

  await recordAuditLog({
    actorId: auth.userId,
    action: "request.internal_note_added",
    entityType: "InternalNote",
    entityId: note.id,
    afterJson: { requestId },
  });

  return note;
}

export async function listSpecialistsWithMetrics(auth: AuthContext) {
  requirePermission(auth, "reporting.view");

  const specialists = await prisma.user.findMany({
    where: {
      isActive: true,
      isBanned: false,
      roles: {
        some: {
          role: {
            code: { in: [RoleCode.OPERATOR, RoleCode.ADMIN, RoleCode.SUPER_ADMIN] },
          },
        },
      },
    },
    select: {
      id: true,
      fullName: true,
      phone: true,
      roles: { select: { role: { select: { code: true, nameFa: true } } } },
      assignedRequests: {
        select: {
          id: true,
          status: true,
          submittedAt: true,
          createdAt: true,
          offers: {
            select: { createdAt: true },
            orderBy: { createdAt: "asc" },
            take: 1,
          },
        },
      },
    },
  });

  return specialists.map((sp) => {
    const totalAssigned = sp.assignedRequests.length;
    const convertedCount = sp.assignedRequests.filter(
      (r) =>
        r.status === ProductRequestStatus.CONVERTED_TO_ORDER ||
        r.status === ProductRequestStatus.CLOSED,
    ).length;
    const activeCount = sp.assignedRequests.filter((r) =>
      (
        [
          ProductRequestStatus.UNDER_REVIEW,
          ProductRequestStatus.NEEDS_INFORMATION,
          ProductRequestStatus.SOURCING,
          ProductRequestStatus.OFFERED,
        ] as ProductRequestStatus[]
      ).includes(r.status),
    ).length;

    const handlingHours: number[] = [];
    for (const r of sp.assignedRequests) {
      const firstOffer = r.offers[0];
      const baseTime = r.submittedAt ?? r.createdAt;
      if (firstOffer) {
        handlingHours.push(
          Math.max(
            0,
            (firstOffer.createdAt.getTime() - baseTime.getTime()) / 3600000,
          ),
        );
      }
    }

    const avgHandlingHours =
      handlingHours.length > 0
        ? Math.round(
            (handlingHours.reduce((a, b) => a + b, 0) / handlingHours.length) *
              10,
          ) / 10
        : null;

    const conversionRate =
      totalAssigned > 0
        ? Math.round((convertedCount / totalAssigned) * 100)
        : 0;

    return {
      id: sp.id,
      fullName: sp.fullName,
      phone: sp.phone,
      roles: sp.roles.map((r) => r.role),
      totalAssigned,
      activeCount,
      convertedCount,
      conversionRate,
      avgHandlingHours,
    };
  });
}
