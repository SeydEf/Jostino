import { NextResponse } from "next/server";
import { assertSameOrigin, handleApiError } from "@/lib/auth/http";
import { requireAuthContext } from "@/lib/auth/session";
import { ValidationError } from "@/lib/utils/errors";
import { uploadPrivateFile } from "@/server/services/file.service";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const auth = await requireAuthContext();
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      throw new ValidationError("فایلی برای آپلود انتخاب نشده است.");
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const saved = await uploadPrivateFile({
      auth,
      fileName: file.name,
      mimeType: file.type,
      buffer,
    });

    return NextResponse.json(saved, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
