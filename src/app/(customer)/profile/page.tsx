import { requireAuthContext } from "@/lib/auth/session";
import { toPersianDigits } from "@/lib/utils/digits";
import { getUserSessions } from "@/server/services/auth.service";
import { getUserProfile } from "@/server/services/user.service";
import { TopAppBar } from "@/components/shared/top-app-bar";
import { LogoutButton } from "@/components/shared/logout-button";
import { Card, CardContent } from "@/components/ui/card";
import { ProfileForm } from "@/components/auth/profile-form";
import { SessionsManager } from "@/components/auth/sessions-manager";

export default async function ProfilePage() {
  const auth = await requireAuthContext();
  const [profile, sessions] = await Promise.all([
    getUserProfile(auth.userId),
    getUserSessions(auth.userId),
  ]);

  const serializedSessions = sessions.map((s) => ({
    id: s.id,
    deviceLabel: s.deviceLabel,
    ipAddress: s.ipAddress,
    lastActiveAt: s.lastActiveAt.toISOString(),
    createdAt: s.createdAt.toISOString(),
  }));

  return (
    <>
      <TopAppBar
        title="پروفایل و امنیت"
        backHref="/dashboard"
        action={<LogoutButton />}
      />
      <main className="mx-auto max-w-3xl space-y-4 p-4">
        <Card>
          <CardContent className="space-y-1 p-4">
            <p className="text-xs text-[var(--text-muted)]">شماره موبایل تأییدشده</p>
            <p className="text-base font-bold tabular-nums-fa">
              {toPersianDigits(auth.phone)}
            </p>
          </CardContent>
        </Card>

        <ProfileForm
          initialFullName={profile?.fullName ?? null}
          initialEmail={profile?.email ?? null}
          initialNationalCode={profile?.nationalCode ?? null}
        />

        <SessionsManager
          initialSessions={serializedSessions}
          currentSessionId={auth.sessionId}
        />
      </main>
    </>
  );
}
