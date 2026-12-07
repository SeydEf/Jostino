import Link from "next/link";
import { OfferStatus } from "@prisma/client";
import { Sparkles } from "lucide-react";
import { requireAuthContext } from "@/lib/auth/session";
import { toPersianDigits } from "@/lib/utils/digits";
import { OFFER_STATUS_META } from "@/modules/offers/labels";
import { listAllCustomerOffers } from "@/server/services/offer.service";
import { TopAppBar } from "@/components/shared/top-app-bar";
import { EmptyState } from "@/components/shared/empty-state";
import { JalaliDate } from "@/components/shared/jalali-date";
import { PriceDisplay } from "@/components/shared/price-display";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

export default async function CustomerOffersPage() {
  const auth = await requireAuthContext();
  const offers = await listAllCustomerOffers(auth);

  return (
    <>
      <TopAppBar title="پیشنهادهای دریافتی" backHref="/dashboard" />
      <main className="mx-auto max-w-3xl space-y-3 p-4">
        {offers.length === 0 ? (
          <EmptyState
            icon={<Sparkles className="h-6 w-6" />}
            title="هنوز پیشنهادی دریافت نکرده‌اید"
            description="پس از ثبت درخواست و بررسی توسط کارشناسان تأمین، پیشنهادها اینجا نمایش داده می‌شوند."
          />
        ) : (
          offers.map((offer) => {
            const meta =
              OFFER_STATUS_META[offer.status as OfferStatus] ??
              OFFER_STATUS_META.SENT;
            return (
              <Link
                key={offer.id}
                href={`/requests/${offer.requestId}`}
                className="block"
              >
                <Card className="hover:border-[#2481cc]/50">
                  <CardContent className="space-y-2 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="text-sm font-bold">{offer.title}</h2>
                        <p className="text-xs text-[var(--text-muted)]">
                          بابت درخواست: {offer.request.title} (
                          {offer.request.requestCode})
                        </p>
                      </div>
                      <Badge tone={meta.tone}>{meta.label}</Badge>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <PriceDisplay
                        amountRial={BigInt(offer.sellingPriceRial)}
                        className="text-[#2481cc]"
                      />
                      <span className="text-[var(--text-muted)]">
                        تطابق {toPersianDigits(Math.round(offer.matchScore))}٪ •
                        اعتبار تا <JalaliDate value={offer.expiresAt} />
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            );
          })
        )}
      </main>
    </>
  );
}
