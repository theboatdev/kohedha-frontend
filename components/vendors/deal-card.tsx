import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tag, Edit, Trash2, ImageOff, CalendarRange, Clock, Ticket, Zap, Stamp, Radio } from "lucide-react";
import { useVenueFeatures } from "@/lib/features";
import { format } from "date-fns";

export type DealStatus =
  | "active"
  | "expired"
  | "coming-soon"
  | "paused"
  | "sold-out";

export type DealCategory =
  | "food-beverage"
  | "entertainment"
  | "accommodation"
  | "wellness-spa"
  | "shopping"
  | "travel-adventure"
  | "dining-experience"
  | "events"
  | "other";

export type DealItem = {
  id: string;
  title: string;
  category: DealCategory;
  description: string;
  status: DealStatus;
  priority: number;
  mainImage?: string;
  tags: string[];
  isPublished: boolean;
  createdAt: string;
  startDate?: string;
  endDate?: string;
  dealType?: string;
  activeWindow?: { daysOfWeek: number[]; startTime?: string; endTime?: string };
  voucherConfig?: { claimExpiryMinutes?: number; rewardLabel?: string };
  limitedQuantityConfig?: {
    totalQuantity?: number;
    remainingQuantity?: number;
    claimExpiryMinutes?: number;
    rewardLabel?: string;
  };
  loyaltyConfig?: {
    stampsRequired?: number;
    claimExpiryMinutes?: number;
    rewardLabel?: string;
  };
  isActiveNow?: boolean | null;
  /** Switched on for Beacon (customers' "I'm Out" requests). */
  beaconEnabled?: boolean;
  backendData?: any;
};

type DealCardProps = {
  deal: DealItem;
  onStatusChange: (id: string, status: DealStatus) => void;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
};

const statusConfig: Record<
  DealStatus,
  { label: string; dot: string; badge: string }
> = {
  active: {
    label: "Active",
    dot: "bg-emerald-400",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  expired: {
    label: "Expired",
    dot: "bg-gray-400",
    badge: "bg-gray-100 text-gray-700 border-gray-300",
  },
  "coming-soon": {
    label: "Coming Soon",
    dot: "bg-blue-400",
    badge: "bg-blue-50 text-blue-700 border-blue-200",
  },
  paused: {
    label: "Paused",
    dot: "bg-amber-400",
    badge: "bg-amber-50 text-amber-700 border-amber-200",
  },
  "sold-out": {
    label: "Sold Out",
    dot: "bg-red-400",
    badge: "bg-red-50 text-red-700 border-red-200",
  },
};

const categoryLabels: Record<DealCategory, string> = {
  "food-beverage": "Food & Beverage",
  entertainment: "Entertainment",
  accommodation: "Accommodation",
  "wellness-spa": "Wellness & Spa",
  shopping: "Shopping",
  "travel-adventure": "Travel & Adventure",
  "dining-experience": "Dining Experience",
  events: "Events",
  other: "Other",
};

export function DealCard({
  deal,
  onStatusChange,
  onEdit,
  onDelete,
}: DealCardProps) {
  const cfg = statusConfig[deal.status];
  const { has } = useVenueFeatures();

  const formattedDate = new Date(deal.createdAt).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return (
    <div className="group flex bg-white border border-gray-100 rounded-2xl overflow-hidden hover:border-gray-200 hover:shadow-md transition-all duration-200 w-full">
      {/* Image panel */}
      <div className="hidden sm:block relative w-44 lg:w-52 flex-shrink-0 bg-gray-50">
        {deal.mainImage ? (
          <img
            src={deal.mainImage}
            alt={deal.title}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-gray-300">
            <ImageOff className="w-7 h-7" />
            <span className="text-xs font-poppins">No image</span>
          </div>
        )}
        {/* Priority pill overlaid on image */}
        <div className="absolute bottom-2 left-2">
          <span className="font-poppins text-xs font-semibold bg-black/70 text-white px-2 py-0.5 rounded-full backdrop-blur-sm">
            Priority {deal.priority}
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="flex flex-col flex-1 min-w-0 p-5 gap-3">
        {/* Top row: title + status + actions */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span
                className={`inline-block w-1.5 h-1.5 rounded-full flex-shrink-0 ${cfg.dot}`}
              />
              <span
                className={`font-poppins text-xs font-medium px-2 py-0.5 rounded-full border ${cfg.badge}`}
              >
                {cfg.label}
              </span>
              {deal.isPublished && (
                <span className="font-poppins text-xs font-medium px-2 py-0.5 rounded-full border bg-blue-50 text-blue-700 border-blue-200">
                  Published
                </span>
              )}
              {deal.beaconEnabled && has("beacon") && (
                <span className="inline-flex items-center gap-1 font-poppins text-xs font-medium px-2 py-0.5 rounded-full border bg-orange-50 text-orange-700 border-orange-200">
                  <Radio className="w-3 h-3" />
                  Beacon
                </span>
              )}
              {deal.dealType === "ambient" && deal.isActiveNow != null && (
                <span
                  className={`inline-flex items-center gap-1 font-poppins text-xs font-medium px-2 py-0.5 rounded-full border ${
                    deal.isActiveNow
                      ? "bg-green-50 text-green-700 border-green-200"
                      : "bg-gray-50 text-gray-500 border-gray-200"
                  }`}
                >
                  <Clock className="w-3 h-3" />
                  {deal.isActiveNow ? "Valid now" : "Not active"}
                </span>
              )}
              {deal.dealType === "voucher" && (
                <span className="inline-flex items-center gap-1 font-poppins text-xs font-medium px-2 py-0.5 rounded-full border bg-violet-50 text-violet-700 border-violet-200">
                  <Ticket className="w-3 h-3" />
                  Voucher
                </span>
              )}
              {deal.dealType === "limited-quantity" && (
                <span className="inline-flex items-center gap-1 font-poppins text-xs font-medium px-2 py-0.5 rounded-full border bg-orange-50 text-orange-700 border-orange-200">
                  <Zap className="w-3 h-3" />
                  {deal.limitedQuantityConfig?.remainingQuantity ?? "—"} /{" "}
                  {deal.limitedQuantityConfig?.totalQuantity ?? "—"} left
                </span>
              )}
              {deal.dealType === "loyalty" && (
                <span className="inline-flex items-center gap-1 font-poppins text-xs font-medium px-2 py-0.5 rounded-full border bg-pink-50 text-pink-700 border-pink-200">
                  <Stamp className="w-3 h-3" />
                  Buy {deal.loyaltyConfig?.stampsRequired ?? "—"}, get 1 free
                </span>
              )}
            </div>
            <h3 className="font-poppins font-semibold text-base text-gray-900 leading-snug truncate">
              {deal.title}
            </h3>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <button
              onClick={() => onEdit(deal.id)}
              className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
              title="Edit deal"
            >
              <Edit className="w-4 h-4" />
            </button>
            <button
              onClick={() => onDelete(deal.id)}
              className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
              title="Delete deal"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Description */}
        {deal.description && (
          <p className="font-poppins text-xs text-gray-500 leading-relaxed line-clamp-2">
            {deal.description}
          </p>
        )}

        {/* Meta chips */}
        <div className="flex flex-wrap items-center gap-3 mt-auto">
          <span className="font-poppins text-xs px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
            {categoryLabels[deal.category]}
          </span>
          <div className="w-px h-3 bg-gray-200" />
          <span className="font-poppins text-xs text-gray-500">
            {formattedDate}
          </span>
          {(deal.startDate || deal.endDate) && (
            <>
              <div className="w-px h-3 bg-gray-200" />
              <div className="flex items-center gap-1.5">
                <CalendarRange className="w-3 h-3 flex-shrink-0 text-gray-400" />
                <span className="font-poppins text-xs text-gray-500">
                  {deal.startDate
                    ? format(new Date(deal.startDate), "MMM d, yyyy")
                    : "—"}
                  {" → "}
                  {deal.endDate
                    ? format(new Date(deal.endDate), "MMM d, yyyy")
                    : "—"}
                </span>
              </div>
            </>
          )}
          {deal.tags && deal.tags.length > 0 && (
            <>
              <div className="w-px h-3 bg-gray-200" />
              <div className="flex items-center gap-1.5 text-gray-400">
                <Tag className="w-3 h-3 flex-shrink-0" />
                <span className="font-poppins text-xs text-gray-500 truncate max-w-[160px]">
                  {deal.tags.slice(0, 3).join(", ")}
                  {deal.tags.length > 3 ? ` +${deal.tags.length - 3}` : ""}
                </span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
