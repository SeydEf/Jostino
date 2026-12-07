import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/auth/http";
import { requireAuthContext } from "@/lib/auth/session";
import { getAuthorizedFileContent } from "@/server/services/file.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const auth = await requireAuthContext();
    const { id } = await context.params;
    const { file, buffer } = await getAuthorizedFileContent(id, auth);

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": file.mimeType,
        "Content-Length": String(buffer.byteLength),
        "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(file.originalName)}`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, max-age=3600",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
