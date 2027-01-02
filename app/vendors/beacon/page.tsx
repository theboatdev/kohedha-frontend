"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Loader2, Radio, Settings2 } from "lucide-react";
import { VendorLayout } from "@/components/vendors/vendor-layout";
import { BeaconSettingsDialog } from "@/components/vendors/beacon-settings-dialog";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import {
  BeaconApiError,
  disableBeaconOffer,
  enrolBeaconOffer,
  getBeaconOffers,
  getBeaconVibes,
  savedSettings,
  type BeaconOffer,
  type BeaconSettings,
  type FieldError,
  type Vibe,
} from "@/lib/beacon";

const TYPE_LABEL: Record<string, string> = {
  ambient: "Always-on",
  voucher: "Voucher",
  "limited-quantity": "Limited quantity",
  loyalty: "Loyalty card",
};

const lkr = (n: number) => `LKR ${n.toLocaleString("en-LK")}`;

/** One line summing up what the deal is shown for, e.g. "Rooftop, Live music · 2–8 people · up to 6 km". */
function summary(offer: BeaconOffer, vibes: Vibe[]) {
  const s = savedSettings(offer);
  if (!s) return null;
  const names = s.vibes.map((k) => vibes.find((v) => v.key === k)?.label ?? k).join(", ");
  const parts = [
    names,
    `${s.partyMin}–${s.partyMax} people`,
    `${lkr(s.budgetMin)}–${s.budgetMax.toLocaleString("en-LK")}`,
    `up to ${s.maxDistanceKm} km`,
    s.maxBid > 0 ? `bids up to ${lkr(s.maxBid)}` : "no bidding",
  ];
  return parts.join(" · ");
}

/** Why an enrolled deal can't be found by beacons yet, or won't be shown right now. */
function warning(offer: BeaconOffer): string | null {
  if (!offer.beacon.enabled) return null;
  if (!offer.indexed) return "Customers can't find this deal yet. Set your venue's location on the map in Venue Details.";
  if (!offer.isPublished) return "This deal isn't published, so beacons won't show it until you publish it.";
  if (offer.status !== "active") return `This deal is ${offer.status.replace("-", " ")}, so beacons won't show it right now.`;
  return null;
}

export default function BeaconPage() {
  const { toast } = useToast();
  const [offers, setOffers] = useState<BeaconOffer[]>([]);
  const [vibes, setVibes] = useState<Vibe[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ offer: BeaconOffer; initial: BeaconSettings | null } | null>(null);
  const [serverErrors, setServerErrors] = useState<FieldError[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [o, v] = await Promise.all([getBeaconOffers(), getBeaconVibes()]);
      setOffers(o);
      setVibes(v);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Couldn't load your deals");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const replace = (updated: BeaconOffer) => setOffers((list) => list.map((o) => (o.dealId === updated.dealId ? updated : o)));

  const openSettings = (offer: BeaconOffer) => {
    setServerErrors([]);
    setEditing({ offer, initial: savedSettings(offer) });
  };

  const onToggle = async (offer: BeaconOffer, on: boolean) => {
    const settings = savedSettings(offer);
    // Switching on a deal that was never set up: ask for its settings first.
    if (on && !settings) return openSettings(offer);
    setBusy(offer.dealId);
    try {
      const updated = on ? await enrolBeaconOffer(offer.dealId, settings!) : await disableBeaconOffer(offer.dealId);
      replace(updated);
      toast({
        title: on ? "Deal is on Beacon" : "Deal removed from Beacon",
        description: on ? `${offer.dealName} can now be offered to nearby beacons.` : `${offer.dealName} won't be offered to beacons.`,
      });
    } catch (err) {
      toast({ title: "Couldn't save", description: err instanceof Error ? err.message : "Please try again.", variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  const onSave = async (settings: BeaconSettings) => {
    if (!editing) return;
    setBusy(editing.offer.dealId);
    setServerErrors([]);
    try {
      const updated = await enrolBeaconOffer(editing.offer.dealId, settings);
      replace(updated);
      setEditing(null);
      toast({ title: "Beacon settings saved", description: `${updated.dealName} is on Beacon.` });
    } catch (err) {
      if (err instanceof BeaconApiError && err.errors.length) setServerErrors(err.errors);
      else toast({ title: "Couldn't save", description: err instanceof Error ? err.message : "Please try again.", variant: "destructive" });
    } finally {
      setBusy(null);
    }
  };

  const onCount = useMemo(() => offers.filter((o) => o.beacon.enabled).length, [offers]);

  return (
    <VendorLayout pageTitle="Beacon">
      <div style={{ minHeight: "100vh", background: "#F0F0EE" }}>
        <div className="max-w-5xl mx-auto px-4 py-6 sm:px-6 sm:py-8 lg:py-12">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mb-8">
            <div className="max-w-2xl">
              <h1 className="font-poppins text-2xl font-semibold text-[#0D0D0D]">Beacon</h1>
              <p className="mt-1 text-sm text-[#5A5A56]">
                When a customer nearby taps &ldquo;I&rsquo;m Out&rdquo;, the deals you switch on here can be offered to them. Pick
                which beacons each deal fits and how much you&rsquo;ll bid to rank higher.
              </p>
            </div>
            {!loading && !loadError && (
              <div
                className="flex items-center gap-3 self-start px-5 py-2.5 rounded-full whitespace-nowrap"
                style={{ background: "#0D0D0D" }}
              >
                <Radio className="w-4 h-4 text-white/90" />
                <span className="text-sm font-medium text-white/90">
                  {onCount} <span className="text-white/40">of {offers.length} deals on</span>
                </span>
              </div>
            )}
          </div>

          {loading ? (
            <div className="flex justify-center py-24">
              <Loader2 className="h-7 w-7 animate-spin text-[#8A8A86]" />
            </div>
          ) : loadError ? (
            <div className="rounded-2xl bg-white p-8 text-center">
              <p className="font-poppins font-medium text-[#0D0D0D]">Couldn&rsquo;t load your deals</p>
              <p className="mt-1 text-sm text-[#8A8A86]">{loadError}</p>
              <Button onClick={load} variant="outline" className="mt-4 h-11 rounded-full px-6">
                Try again
              </Button>
            </div>
          ) : offers.length === 0 ? (
            <div className="rounded-2xl bg-white p-10 text-center">
              <p className="font-poppins font-medium text-[#0D0D0D]">No deals yet</p>
              <p className="mt-1 text-sm text-[#8A8A86]">Create a deal first, then switch it on for Beacon here.</p>
              <Button asChild className="mt-4 h-11 rounded-full px-6 bg-[#0D0D0D] text-white hover:bg-[#2a2a2a]">
                <Link href="/vendors/deals">Go to Deals</Link>
              </Button>
            </div>
          ) : (
            <ul className="space-y-3">
              {offers.map((offer) => {
                const line = summary(offer, vibes);
                const warn = warning(offer);
                const isBusy = busy === offer.dealId;
                return (
                  <li key={offer.dealId} className="rounded-2xl bg-white p-5" style={{ border: "1px solid #E8E8E4" }}>
                    <div className="flex items-start gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-poppins font-medium text-[#0D0D0D] truncate">{offer.dealName}</p>
                          <span className="text-xs rounded-full border border-[#E8E8E4] px-2 py-0.5 text-[#5A5A56]">
                            {TYPE_LABEL[offer.dealType] ?? offer.dealType}
                          </span>
                          {offer.beacon.enabled && (
                            <span className="inline-flex items-center gap-1 text-xs rounded-full border border-orange-200 bg-orange-50 px-2 py-0.5 text-orange-700">
                              <Radio className="h-3 w-3" /> On Beacon
                            </span>
                          )}
                        </div>
                        {offer.eligible ? (
                          <p className="mt-1.5 text-sm text-[#5A5A56]">
                            {line ?? "Not set up yet. Switch it on to choose who it's shown to."}
                          </p>
                        ) : (
                          <p className="mt-1.5 text-sm text-[#8A8A86]">Loyalty card deals can&rsquo;t be used for Beacon.</p>
                        )}
                        {offer.beacon.extraPerk && offer.eligible && (
                          <p className="mt-1 text-xs text-[#8A8A86]">Beacon extra: {offer.beacon.extraPerk}</p>
                        )}
                        {warn && (
                          <p className="mt-2 flex items-start gap-1.5 text-xs text-amber-700">
                            <AlertTriangle className="mt-px h-3.5 w-3.5 flex-none" />
                            {warn}
                          </p>
                        )}
                      </div>
                      {offer.eligible && (
                        <div className="flex flex-none items-center gap-3">
                          {isBusy && <Loader2 className="h-4 w-4 animate-spin text-[#8A8A86]" />}
                          <Switch
                            aria-label={`Beacon for ${offer.dealName}`}
                            checked={offer.beacon.enabled}
                            disabled={isBusy}
                            onCheckedChange={(on) => onToggle(offer, on)}
                          />
                        </div>
                      )}
                    </div>
                    {offer.eligible && (
                      <div className="mt-3 flex justify-end">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isBusy}
                          onClick={() => openSettings(offer)}
                          className="h-10 rounded-full px-4 font-poppins"
                        >
                          <Settings2 className="mr-1.5 h-4 w-4" />
                          {savedSettings(offer) ? "Edit settings" : "Set up"}
                        </Button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      <BeaconSettingsDialog
        open={Boolean(editing)}
        onOpenChange={(o) => !o && setEditing(null)}
        dealName={editing?.offer.dealName ?? ""}
        vibes={vibes}
        initial={editing?.initial ?? null}
        saving={Boolean(editing && busy === editing.offer.dealId)}
        serverErrors={serverErrors}
        onSave={onSave}
      />
    </VendorLayout>
  );
}
