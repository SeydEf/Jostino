import { NextResponse } from "next/server";
import { assertSameOrigin, handleApiError } from "@/lib/auth/http";
import { requireAuthContext } from "@/lib/auth/session";
import { addInternalNote } from "@/server/services/admin-request.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    assertSameOrigin(request);
    const auth = await requireAuthContext();
    const { id } = await context.params;
    const body = await request.json();
    const note = await addInternalNote(auth, id, body);
    return NextResponse.json({ note }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
