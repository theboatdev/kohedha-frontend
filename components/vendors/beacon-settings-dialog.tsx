"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { BeaconSettings, FieldError, Vibe } from "@/lib/beacon";

const DEFAULTS: BeaconSettings = {
  vibes: [],
  maxDistanceKm: 5,
  partyMin: 1,
  partyMax: 6,
  budgetMin: 0,
  budgetMax: 20000,
  maxBid: 0,
  dailyBudget: 0,
  extraPerk: null,
};

type NumberKey = Exclude<keyof BeaconSettings, "vibes" | "extraPerk">;

/** Checks the form the way the backend does, so most mistakes show before saving. */
function validate(s: BeaconSettings): Record<string, string> {
  const e: Record<string, string> = {};
  const int = (k: NumberKey, min: number, max: number, label: string) => {
    const v = s[k];
    if (!Number.isInteger(v) || v < min || v > max) e[k] = `${label} must be a whole number from ${min} to ${max.toLocaleString()}`;
  };
  if (!s.vibes.length) e.vibes = "Pick at least one vibe";
  if (!Number.isFinite(s.maxDistanceKm) || s.maxDistanceKm < 0.5 || s.maxDistanceKm > 20) e.maxDistanceKm = "Distance must be from 0.5 to 20 km";
  int("partyMin", 1, 20, "Smallest party");
  int("partyMax", 1, 20, "Largest party");
  int("budgetMin", 0, 1_000_000, "Lowest budget");
  int("budgetMax", 0, 1_000_000, "Highest budget");
  int("maxBid", 0, 100_000, "Max bid");
  int("dailyBudget", 0, 10_000_000, "Daily budget");
  if (!e.partyMax && !e.partyMin && s.partyMin > s.partyMax) e.partyMax = "Largest party can't be smaller than the smallest";
  if (!e.budgetMax && !e.budgetMin && s.budgetMin > s.budgetMax) e.budgetMax = "Highest budget can't be below the lowest";
  if ((s.extraPerk ?? "").trim().length > 60) e.extraPerk = "Keep it to 60 characters";
  return e;
}

export function BeaconSettingsDialog({
  open,
  onOpenChange,
  dealName,
  vibes,
  initial,
  saving,
  serverErrors,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dealName: string;
  vibes: Vibe[];
  initial: BeaconSettings | null;
  saving: boolean;
  serverErrors: FieldError[];
  onSave: (settings: BeaconSettings) => void;
}) {
  const [form, setForm] = useState<BeaconSettings>(initial ?? DEFAULTS);
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (open) {
      setForm(initial ?? DEFAULTS);
      setTouched(false);
    }
  }, [open, initial]);

  const errors = touched ? validate(form) : {};
  for (const se of serverErrors) if (!errors[se.field]) errors[se.field] = se.message;

  const setNum = (k: NumberKey) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value === "" ? NaN : Number(e.target.value) }));

  const toggleVibe = (key: string) =>
    setForm((f) => ({ ...f, vibes: f.vibes.includes(key) ? f.vibes.filter((v) => v !== key) : [...f.vibes, key] }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (Object.keys(validate(form)).length) return;
    onSave({ ...form, extraPerk: form.extraPerk?.trim() || null });
  };

  const field = (k: NumberKey, label: string, opts: { suffix?: string; step?: string; hint?: string } = {}) => (
    <div className="space-y-1.5">
      <Label htmlFor={`beacon-${k}`} className="font-poppins text-sm text-[#3A3A38]">
        {label}
      </Label>
      <div className="relative">
        <Input
          id={`beacon-${k}`}
          type="number"
          inputMode="numeric"
          step={opts.step ?? "1"}
          value={Number.isFinite(form[k]) ? form[k] : ""}
          onChange={setNum(k)}
          aria-invalid={Boolean(errors[k])}
          className={`h-11 rounded-xl ${opts.suffix ? "pr-14" : ""} ${errors[k] ? "border-red-400" : ""}`}
        />
        {opts.suffix && (
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#8A8A86]">{opts.suffix}</span>
        )}
      </div>
      {errors[k] ? (
        <p className="text-xs text-red-600">{errors[k]}</p>
      ) : (
        opts.hint && <p className="text-xs text-[#8A8A86]">{opts.hint}</p>
      )}
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={(o) => !saving && onOpenChange(o)}>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-2xl border-[#E8E8E4] bg-white text-[#0D0D0D] sm:max-w-lg sm:rounded-2xl">
        <form onSubmit={submit} noValidate>
          <DialogHeader>
            <DialogTitle className="font-poppins">Beacon settings</DialogTitle>
            <DialogDescription className="text-[#6B6B67]">
              Which beacons &ldquo;{dealName}&rdquo; is shown to. Customers only see offers that fit their vibe, party and budget.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 py-5">
            <fieldset className="space-y-2">
              <legend className="font-poppins text-sm text-[#3A3A38] mb-2">Vibes this deal fits</legend>
              <div className="flex flex-wrap gap-2">
                {vibes.map((v) => {
                  const on = form.vibes.includes(v.key);
                  return (
                    <button
                      key={v.key}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggleVibe(v.key)}
                      className={`min-h-[40px] rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2 ${
                        on ? "border-[#0D0D0D] bg-[#0D0D0D] text-white" : "border-[#E8E8E4] bg-white text-[#3A3A38] hover:bg-[#F6F6F4]"
                      }`}
                    >
                      {v.label}
                    </button>
                  );
                })}
              </div>
              {errors.vibes && <p className="text-xs text-red-600">{errors.vibes}</p>}
            </fieldset>

            {field("maxDistanceKm", "Furthest distance you'll serve", { suffix: "km", step: "0.5" })}

            <div className="grid grid-cols-2 gap-4">
              {field("partyMin", "Smallest party", { suffix: "people" })}
              {field("partyMax", "Largest party", { suffix: "people" })}
            </div>

            <div className="grid grid-cols-2 gap-4">
              {field("budgetMin", "Lowest party budget", { suffix: "LKR" })}
              {field("budgetMax", "Highest party budget", { suffix: "LKR" })}
            </div>

            <div className="rounded-xl bg-[#F6F6F4] p-4 space-y-4">
              <div>
                <p className="font-poppins text-sm font-medium text-[#0D0D0D]">Bidding</p>
                <p className="text-xs text-[#8A8A86] mt-0.5">
                  A higher bid ranks the deal higher. You&rsquo;re charged only when a customer books it and shows their QR code, and
                  only what it took to beat the next venue. Leave both at 0 to be listed without bidding.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                {field("maxBid", "Max bid per beacon", { suffix: "LKR" })}
                {field("dailyBudget", "Daily budget", { suffix: "LKR" })}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="beacon-extraPerk" className="font-poppins text-sm text-[#3A3A38]">
                Beacon-only extra <span className="text-[#8A8A86]">(optional)</span>
              </Label>
              <Input
                id="beacon-extraPerk"
                maxLength={60}
                placeholder="+ free dessert"
                value={form.extraPerk ?? ""}
                onChange={(e) => setForm((f) => ({ ...f, extraPerk: e.target.value }))}
                className={`h-11 rounded-xl ${errors.extraPerk ? "border-red-400" : ""}`}
              />
              {errors.extraPerk ? (
                <p className="text-xs text-red-600">{errors.extraPerk}</p>
              ) : (
                <p className="text-xs text-[#8A8A86]">Shown on the offer card to customers who cast a beacon.</p>
              )}
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => onOpenChange(false)}
              className="h-11 rounded-full border-[#E8E8E4] bg-white px-6 font-poppins text-[#3A3A38] hover:bg-[#F6F6F4]"
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving} className="h-11 rounded-full px-6 font-poppins bg-[#0D0D0D] text-white hover:bg-[#2a2a2a]">
              {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save and turn on
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
