"use client";

import { useActionState, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { MapPin, Plus, Banknote, CreditCard, Building2 } from "lucide-react";
import { placeOrder, type CheckoutState } from "@/lib/actions/checkout";
import { addAddressAction, updateAddressAction, deleteAddress, type AddressState } from "@/lib/actions/address";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { BD_DIVISIONS, districtsFor } from "@/lib/bd-locations";
import { postalCodesFor } from "@/lib/bd-postal-codes";
import { isInsideDhaka } from "@/lib/delivery";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

type Address = {
  id: string;
  fullName: string;
  phone: string;
  division: string;
  district: string;
    thana: string;
  postalCode: string | null;
  addressLine: string;
  isDefault: boolean;
};

export function CheckoutForm({ addresses, codBlocked = false, advanceRequired = false }: { addresses: Address[]; codBlocked?: boolean; advanceRequired?: boolean }) {
  const t = useTranslations("Checkout");
  const PAYMENT_METHODS = [
    { value: "COD", label: t("cod"), available: !codBlocked && !advanceRequired, logo: null, icon: Banknote },
    { value: "EPS", label: "EPS", available: true, logo: null, icon: CreditCard },
  ];
  const [orderState, orderAction, orderPending] = useActionState<CheckoutState, FormData>(
    placeOrder,
    {}
  );
  const [addrState, addrAction, addrPending] = useActionState<AddressState, FormData>(
    addAddressAction,
    {}
  );
  const [editState, editAction, editPending] = useActionState<AddressState, FormData>(
    updateAddressAction,
    {}
  );
  const [localAddresses, setLocalAddresses] = useState(addresses);
    useEffect(() => {
    setLocalAddresses(addresses);
  }, [addresses]);

  const [showAddressForm, setShowAddressForm] = useState(addresses.length === 0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const editingAddress = editingId ? localAddresses.find((a) => a.id === editingId) ?? null : null;
  const [divisionValue, setDivisionValue] = useState("");
  const [districtValue, setDistrictValue] = useState("");
  const [postalValue, setPostalValue] = useState("");
  const [selectedAddress, setSelectedAddress] = useState("");
  useEffect(() => {
    setDivisionValue(editingAddress?.division ?? "");
    setDistrictValue(editingAddress?.district ?? "");
    setPostalValue(editingAddress?.postalCode ?? "");
  }, [editingId]);
  // অ্যাড্রেস সেভের পরে প্রপ আপডেট হলেও স্টেট আপডেট হয় না —
  // ডিফল্ট/প্রথম ঠিকানা অটো-সিলেক্ট রাখি যাতে অর্ডার বাটন আটকে না থাকে
    const effectiveAddressId =
    selectedAddress ||
    localAddresses.find((a) => a.isDefault)?.id ||
    localAddresses[0]?.id ||
    "";

  // নির্বাচিত ঠিকানা অনুযায়ী ডেলিভারি চার্জ আপডেট করতে অর্ডার সামারিকে জানাই
  useEffect(() => {
    const selected = localAddresses.find((a) => a.id === effectiveAddressId);
    const inside = isInsideDhaka(selected?.division);
    const detail = { isDhaka: inside, district: selected?.district ?? "", division: selected?.division ?? "" };
    // listener রেজিস্ট্রেশনের পরে ফায়ার হয় তা নিশ্চিত করতে setTimeout ব্যবহার
    const t = setTimeout(() => {
      window.dispatchEvent(new CustomEvent("checkout:address-zone", { detail }));
    }, 0);
    return () => clearTimeout(t);
  }, [effectiveAddressId, localAddresses]);

  // ঠিকানা সেভ সফল হলে ফর্ম বন্ধ ও নতুন ঠিকানা লোকাল স্টেটে যোগ
  const [lastAddressMessage, setLastAddressMessage] = useState(addrState.message);
  if (addrState.message !== lastAddressMessage) {
    setLastAddressMessage(addrState.message);
    if (addrState.message === "ঠিকানা যোগ হয়েছে") {
      setShowAddressForm(false);
      setEditingId(null);
      if (addrState.address) {
        setLocalAddresses((prev) => {
          if (prev.some((a) => a.id === addrState.address!.id)) return prev;
          return [addrState.address!, ...prev];
        });
        setSelectedAddress(addrState.address.id);
      }
    }
  }

  const [lastEditMessage, setLastEditMessage] = useState(editState.message);
  if (editState.message !== lastEditMessage) {
    setLastEditMessage(editState.message);
    if (editState.message === "ঠিকানা আপডেট হয়েছে") {
      setShowAddressForm(false);
      setEditingId(null);
      if (editState.address) {
        setLocalAddresses((prev) =>
          prev.map((a) => (a.id === editState.address!.id ? editState.address! : a))
        );
      }
    }
  }

  return (
    <div className="space-y-6">
      {/* Address */}
      <section className="rounded-xl border bg-card p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="flex items-center gap-2 font-semibold">
            <MapPin className="size-4 text-primary" /> {t("address")}
          </h2>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => {
              setEditingId(null);
              setShowAddressForm((v) => !v);
            }}
          >
            <Plus className="size-4" /> {t("newAddress")}
          </Button>
        </div>

        {localAddresses.length > 0 && (
          <div className="space-y-3">
            {localAddresses.map((a) => (
              <div
                key={a.id}
                className={`flex items-start gap-3 rounded-lg border p-3 transition-colors ${
                  effectiveAddressId === a.id ? "border-primary bg-primary/5" : "hover:bg-muted/50"
                }`}
              >
                <label className="flex flex-1 cursor-pointer items-start gap-3">
                  <input
                    type="radio"
                    name="addressId"
                    value={a.id}
                    checked={effectiveAddressId === a.id}
                    onChange={() => setSelectedAddress(a.id)}
                    className="mt-1"
                  />
                  <span className="text-sm">
                    <span className="font-medium">
                      {a.fullName} — {a.phone}
                      {a.isDefault && (
                        <Badge variant="secondary" className="ml-2">{t("default")}</Badge>
                      )}
                    </span>
                    <span className="block text-muted-foreground">
                      {a.addressLine}, {a.thana}, {a.district}
                      {a.postalCode ? ` - ${a.postalCode}` : ""}, {a.division}
                    </span>
                  </span>
                </label>
                <div className="flex shrink-0 gap-1">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setEditingId(a.id);
                      setShowAddressForm(true);
                    }}
                  >
                    {t("edit")}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-destructive"
                    onClick={async () => {
                      await deleteAddress(a.id);
                      setLocalAddresses((prev) => prev.filter((x) => x.id !== a.id));
                      if (selectedAddress === a.id) setSelectedAddress("");
                    }}
                  >
                    {t("delete")}
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {showAddressForm && (
          <form action={editingId ? editAction : addrAction} className="mt-4 grid gap-3 sm:grid-cols-2">
            {editingId && <input type="hidden" name="id" value={editingId} />}
            <div>
              <Label htmlFor="fullName">{t("fullName")}</Label>
              <Input id="fullName" name="fullName" placeholder={t("namePlaceholder")} defaultValue={editingAddress?.fullName ?? ""} required />
              {(editingId ? editState : addrState).errors?.fullName && (
                <p className="mt-1 text-xs text-destructive">{(editingId ? editState : addrState).errors!.fullName![0]}</p>
              )}
            </div>
            <div>
              <Label htmlFor="phone">{t("phone")}</Label>
              <Input id="phone" name="phone" placeholder="01700000000" defaultValue={editingAddress?.phone ?? ""} required />
              {(editingId ? editState : addrState).errors?.phone && (
                <p className="mt-1 text-xs text-destructive">{(editingId ? editState : addrState).errors!.phone![0]}</p>
              )}
            </div>
            <div>
              <Label>{t("division")}</Label>
              <input type="hidden" name="division" value={divisionValue} />
              <SearchableSelect
                options={[...BD_DIVISIONS]}
                value={divisionValue}
                onChange={(v) => {
                  setDivisionValue(v);
                  setDistrictValue("");
                  setPostalValue("");
                }}
                placeholder={t("divisionPlaceholder")}
                searchPlaceholder={t("divisionSearch")}
              />
              {(editingId ? editState : addrState).errors?.division && (
                <p className="mt-1 text-xs text-destructive">{(editingId ? editState : addrState).errors!.division![0]}</p>
              )}
            </div>
            <div>
              <Label>{t("district")}</Label>
              <input type="hidden" name="district" value={districtValue} />
              <SearchableSelect
                options={districtsFor(divisionValue)}
                value={districtValue}
                onChange={(v) => {
                  setDistrictValue(v);
                  setPostalValue("");
                }}
                placeholder={divisionValue ? t("districtPlaceholder") : t("divisionFirst")}
                searchPlaceholder={t("districtSearch")}
                disabled={!divisionValue}
              />
              {(editingId ? editState : addrState).errors?.district && (
                <p className="mt-1 text-xs text-destructive">{(editingId ? editState : addrState).errors!.district![0]}</p>
              )}
            </div>
            <div>
              <Label htmlFor="thana">{t("thana")}</Label>
              <Input id="thana" name="thana" placeholder={t("thanaPlaceholder")} defaultValue={editingAddress?.thana ?? ""} required />
              {(editingId ? editState : addrState).errors?.thana && (
                <p className="mt-1 text-xs text-destructive">{(editingId ? editState : addrState).errors!.thana![0]}</p>
              )}
            </div>
            <div>
              <Label>{t("postalCode")}</Label>
              <input type="hidden" name="postalCode" value={postalValue} />
              <SearchableSelect
                options={postalCodesFor(districtValue)}
                value={postalValue}
                onChange={setPostalValue}
                placeholder={districtValue ? t("postalPlaceholder") : t("districtFirst")}
                searchPlaceholder={t("postalSearch")}
                disabled={!districtValue}
              />
              {(editingId ? editState : addrState).errors?.postalCode && (
                <p className="mt-1 text-xs text-destructive">{(editingId ? editState : addrState).errors!.postalCode![0]}</p>
              )}
            </div>
            <div className="sm:col-span-2">
              <Label htmlFor="addressLine">{t("addressLine")}</Label>
              <Input id="addressLine" name="addressLine" placeholder={t("addressPlaceholder")} defaultValue={editingAddress?.addressLine ?? ""} required />
              {(editingId ? editState : addrState).errors?.addressLine && (
                <p className="mt-1 text-xs text-destructive">{(editingId ? editState : addrState).errors!.addressLine![0]}</p>
              )}
            </div>
            <div className="sm:col-span-2 flex items-center gap-3">
              <Button type="submit" disabled={editingId ? editPending : addrPending}>
                {(editingId ? editPending : addrPending)
                  ? t("saving")
                  : editingId
                    ? t("updateAddress")
                    : t("saveAddress")}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setShowAddressForm(false);
                  setEditingId(null);
                }}
              >
                {t("cancel")}
              </Button>
              {(editingId ? editState : addrState).message && (
                <span className="text-sm text-emerald-600">
                  {(editingId ? editState : addrState).message}
                </span>
              )}
            </div>
          </form>
        )}
      </section>

      {/* Payment + coupon + order action in one form */}
      <form action={orderAction} id="checkout-form" className="space-y-6">
        <section className="rounded-xl border bg-card p-5">
          <h2 className="mb-4 font-semibold">{t("payment")}</h2>
          {(codBlocked || advanceRequired) && (
            <p className="mb-3 text-sm text-destructive">
              {advanceRequired
                ? "এই অর্ডারটি নিশ্চিত করতে ডেলিভারি চার্জ অগ্রিম পরিশোধ করতে হবে।"
                : "আপনি দুইবার অর্ডার বাতিল করেছেন, তাই ক্যাশ অন ডেলিভারি বন্ধ। EPS-এ ডেলিভারি চার্জ অগ্রিম পরিশোধ করে অর্ডার করুন।"}
            </p>
          )}
          {!codBlocked && !advanceRequired && (
            <p className="mb-3 text-sm text-emerald-600">
              আপনি পণ্য হাতে পেয়ে ক্যাশ অন ডেলিভারিতে মূল্য পরিশোধ করতে পারবেন।
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            {PAYMENT_METHODS.map((m) => (
              <label
                key={m.value}
                className={`flex items-start gap-3 rounded-lg border p-3 ${
                  m.available ? "cursor-pointer hover:bg-muted/50" : "opacity-50"
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value={m.value}
                  defaultChecked={m.value === (codBlocked || advanceRequired ? "EPS" : "COD")}
                  disabled={!m.available}
                  className="mt-1"
                />
                {m.logo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={m.logo}
                    alt={m.label}
                    className="size-8 shrink-0 rounded object-contain"
                  />
                ) : m.icon ? (
                  <span className="flex size-8 shrink-0 items-center justify-center rounded bg-muted text-muted-foreground">
                    <m.icon className="size-4" />
                  </span>
                ) : null}
                <span className="text-sm font-medium">{m.label}</span>
              </label>
            ))}
          </div>
        </section>

        <section className="rounded-xl border bg-card p-5">
          <h2 className="mb-4 font-semibold">{t("couponNote")}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor="couponCode">{t("couponCode")}</Label>
              <Input id="couponCode" name="couponCode" placeholder={t("couponPlaceholder")} className="uppercase" />
            </div>
            <div>
              <Label htmlFor="note">{t("note")}</Label>
              <Textarea id="note" name="note" rows={1} placeholder={t("notePlaceholder")} />
            </div>
          </div>
        </section>

        <div className="space-y-3">
          {effectiveAddressId && <input type="hidden" name="addressId" value={effectiveAddressId} />}
          <Button type="submit" size="lg" className="w-full" disabled={orderPending || !effectiveAddressId}>
            {orderPending ? t("ordering") : t("confirm")}
          </Button>
          {!effectiveAddressId && (
            <p className="text-center text-xs text-destructive">{t("addressRequired")}</p>
          )}
          {orderState.message && (
            <p className="text-center text-sm text-destructive">{orderState.message}</p>
          )}
          {orderState.errors?.addressId && (
            <p className="text-center text-sm text-destructive">{orderState.errors.addressId[0]}</p>
          )}
        </div>
      </form>
    </div>
  );
}
