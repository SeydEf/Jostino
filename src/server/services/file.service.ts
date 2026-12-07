import { FileVisibility } from "@prisma/client";
import { enforceRateLimit } from "@/lib/auth/rate-limit";
import { prisma } from "@/lib/db/prisma";
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/lib/utils/errors";
import type { AuthContext } from "@/modules/auth/types";
import { hasPermission } from "@/server/policies/rbac";
import { getStorageProvider } from "@/server/providers/storage";
import { recordAuditLog } from "@/server/services/audit.service";

export const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_MIME_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

function matchesMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 4) return false;
  if (mimeType === "image/jpeg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mimeType === "image/webp") {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  if (mimeType === "application/pdf") {
    return buffer.subarray(0, 4).toString("ascii") === "%PDF";
  }
  return false;
}

export async function uploadPrivateFile(params: {
  auth: AuthContext;
  fileName: string;
  mimeType: string;
  buffer: Buffer;
  entityType?: string;
  entityId?: string;
}) {
  const { auth, fileName, mimeType, buffer, entityType, entityId } = params;

  enforceRateLimit({
    key: `file:upload:${auth.userId}`,
    limit: 25,
    windowSeconds: 600,
  });

  const ext = ALLOWED_MIME_EXTENSIONS[mimeType];
  if (!ext) {
    throw new ValidationError(
      "فرمت فایل مجاز نیست. فقط تصاویر JPG، PNG، WEBP یا PDF مجاز هستند.",
    );
  }

  if (buffer.byteLength === 0 || buffer.byteLength > MAX_UPLOAD_SIZE_BYTES) {
    throw new ValidationError("حجم فایل باید بین ۱ بایت تا ۵ مگابایت باشد.");
  }

  if (!matchesMagicBytes(buffer, mimeType)) {
    throw new ValidationError("محتوای فایل با فرمت اعلام‌شده مطابقت ندارد.");
  }

  const storage = getStorageProvider();
  const stored = await storage.save({
    buffer,
    extension: ext,
    mimeType,
  });

  const safeName = fileName.replace(/[^\w.\-\u0600-\u06FF\s]/g, "_").slice(0, 200);

  const record = await prisma.storedFile.create({
    data: {
      originalName: safeName || `file.${ext}`,
      mimeType,
      sizeBytes: stored.sizeBytes,
      storageKey: stored.storageKey,
      provider: stored.provider,
      uploadedById: auth.userId,
      visibility: FileVisibility.PRIVATE,
      entityType: entityType ?? null,
      entityId: entityId ?? null,
    },
  });

  await recordAuditLog({
    actorId: auth.userId,
    action: "file.uploaded",
    entityType: "StoredFile",
    entityId: record.id,
    afterJson: {
      mimeType: record.mimeType,
      sizeBytes: record.sizeBytes,
    },
  });

  return {
    id: record.id,
    originalName: record.originalName,
    mimeType: record.mimeType,
    sizeBytes: record.sizeBytes,
    url: `/api/files/${record.id}`,
  };
}

export async function getAuthorizedFileContent(
  fileId: string,
  auth: AuthContext,
) {
  const file = await prisma.storedFile.findUnique({
    where: { id: fileId },
    include: {
      requestAttachments: {
        include: { request: { select: { userId: true } } },
      },
      offerAttachments: {
        include: { offer: { include: { request: { select: { userId: true } } } } },
      },
      messages: {
        include: { conversation: { select: { userId: true } } },
      },
    },
  });

  if (!file) {
    throw new NotFoundError("فایل یافت نشد.");
  }

  const isOwner = file.uploadedById === auth.userId;
  const isAuthorizedStaff =
    hasPermission(auth, "requests.read.all") ||
    hasPermission(auth, "offers.manage") ||
    hasPermission(auth, "orders.read.all") ||
    hasPermission(auth, "support.manage");

  const isLinkedCustomer =
    file.requestAttachments.some((ra) => ra.request.userId === auth.userId) ||
    file.offerAttachments.some(
      (oa) => oa.offer.request.userId === auth.userId,
    ) ||
    file.messages.some((m) => m.conversation.userId === auth.userId);

  if (
    file.visibility !== FileVisibility.PUBLIC &&
    !isOwner &&
    !isAuthorizedStaff &&
    !isLinkedCustomer
  ) {
    throw new ForbiddenError("شما اجازه مشاهده این فایل را ندارید.");
  }

  const storage = getStorageProvider();
  const buffer = await storage.read(file.storageKey);

  return { file, buffer };
}
