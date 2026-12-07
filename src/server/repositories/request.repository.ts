import { ProductRequestStatus } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { ACTIVE_REQUEST_STATUSES } from "@/modules/requests/state-machine";

export async function listRequestsForCustomer(
  userId: string,
  statusFilter?: ProductRequestStatus,
) {
  return prisma.productRequest.findMany({
    where: {
      userId,
      ...(statusFilter ? { status: statusFilter } : {}),
    },
    orderBy: { createdAt: "desc" },
    include: {
      category: { select: { id: true, name: true } },
      subcategory: { select: { id: true, name: true } },
      _count: {
        select: {
          offers: { where: { status: { in: ["SENT", "VIEWED", "SELECTED"] } } },
        },
      },
    },
  });
}

export async function getCustomerDashboardCounts(userId: string) {
  const [activeRequestsCount, needsInfoCount, offeredRequestsCount, activeOrdersCount] =
    await Promise.all([
      prisma.productRequest.count({
        where: { userId, status: { in: [...ACTIVE_REQUEST_STATUSES] } },
      }),
      prisma.productRequest.count({
        where: { userId, status: ProductRequestStatus.NEEDS_INFORMATION },
      }),
      prisma.productRequest.count({
        where: { userId, status: ProductRequestStatus.OFFERED },
      }),
      prisma.order.count({
        where: {
          userId,
          isActive: true,
          status: { notIn: ["COMPLETED", "CANCELLED", "REFUNDED"] },
        },
      }),
    ]);

  return {
    activeRequestsCount,
    needsInfoCount,
    offeredRequestsCount,
    activeOrdersCount,
  };
}

export async function findRequestDetailById(requestId: string) {
  return prisma.productRequest.findUnique({
    where: { id: requestId },
    include: {
      category: { select: { id: true, name: true } },
      subcategory: { select: { id: true, name: true } },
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
      statusHistory: {
        orderBy: { createdAt: "desc" },
        include: {
          changedBy: { select: { id: true, fullName: true } },
        },
      },
    },
  });
}
