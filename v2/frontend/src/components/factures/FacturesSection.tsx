/**
 * src/components/factures/FacturesSection.tsx
 * Layer  : Frontend — composant section
 * Role   : Section complète de gestion des factures manuelles (owner uniquement).
 */

import { useEffect, useState } from "react";

import {
  createFacture,
  deleteFacture,
  fetchFactures,
  updateFacture,
  type FacturePayload,
} from "../../api";
import { downloadFacturePdf } from "../../lib/facturePdf";
import type {
  Facture,
  FactureStatus,
  FreelancerProfile,
  Mission,
} from "../../types";
import FactureCard from "./FactureCard";
import FactureForm from "./FactureForm";

const STATUS_FILTERS: { value: FactureStatus | null; label: string }[] = [
  { value: null, label: "Toutes" },
  { value: "pending_payment", label: "En attente" },
  { value: "paid", label: "Payées" },
  { value: "canceled", label: "Annulées" },
];


function buildSuggestedNumero(factures: Facture[]): string {
  const currentYear = new Date().getFullYear();
  let highest = 0;

  for (const facture of factures) {
    const match = facture.numero.match(/^(\d{4})-(\d+)$/);
    if (!match) continue;
    const year = Number(match[1]);
    const sequence = Number(match[2]);
    if (year === currentYear && Number.isFinite(sequence)) {
      highest = Math.max(highest, sequence);
    }
  }

  return `${currentYear}-${String(highest + 1).padStart(4, "0")}`;
}

interface Props {
  slug: string;
  token: string;
  missions: Mission[];
  profile: FreelancerProfile;
}

export default function FacturesSection({
  slug,
  token,
  missions,
  profile,
}: Props) {
  const [factures, setFactures] = useState<Facture[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<FactureStatus | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [reusing, setReusing] = useState<Facture | undefined>();
  const [editing, setEditing] = useState<Facture | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    fetchFactures(slug, token)
      .then((all) => setFactures(all))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [slug, token]);

  async function handleCreate(data: FacturePayload) {
    const created = await createFacture(slug, data, token);
    setFactures((previous) => [created, ...previous]);
  }

  async function handleUpdate(factureId: number, data: FacturePayload) {
    const updated = await updateFacture(slug, factureId, data, token);
    setFactures((previous) =>
      previous.map((facture) => (facture.id === factureId ? updated : facture)),
    );
  }

  async function handleDelete(factureId: number) {
    if (!window.confirm("Supprimer cette facture ?")) return;
    await deleteFacture(slug, factureId, token);
    setFactures((previous) =>
      previous.filter((facture) => facture.id !== factureId),
    );
  }

  async function handleMarkPaid(factureId: number) {
    const updated = await updateFacture(
      slug,
      factureId,
      { status: "paid" },
      token,
    );
    setFactures((previous) =>
      previous.map((facture) => (facture.id === factureId ? updated : facture)),
    );
  }

  const counts = factures.reduce<Record<string, number>>(
    (accumulator, facture) => {
      accumulator[facture.status] = (accumulator[facture.status] ?? 0) + 1;
      return accumulator;
    },
    {},
  );

  const pendingTotal = factures
    .filter((f) => f.status === "pending_payment")
    .reduce((sum, f) => sum + (parseFloat(f.montant_ttc) || 0), 0);

  // Trimestre en cours
  const now = new Date();
  const q = Math.floor(now.getMonth() / 3);
  const qStart = new Date(now.getFullYear(), q * 3, 1);
  const qEnd   = new Date(now.getFullYear(), q * 3 + 3, 0, 23, 59, 59);
  const quarterLabels = ["T1", "T2", "T3", "T4"];
  const quarterDeadlines = [
    new Date(now.getFullYear(), 3, 30),
    new Date(now.getFullYear(), 6, 31),
    new Date(now.getFullYear(), 9, 31),
    new Date(now.getFullYear() + 1, 0, 31),
  ];
  const nextDeadline = quarterDeadlines[q];
  const nextQuarterLabel = quarterLabels[q];

  // CA encaissé ce trimestre : factures payées dont updated_at est dans le trimestre
  const paidThisQuarter = factures
    .filter((f) => {
      if (f.status !== "paid") return false;
      const d = new Date(f.updated_at);
      return d >= qStart && d <= qEnd;
    })
    .reduce((sum, f) => sum + (parseFloat(f.montant_ttc) || 0), 0);

  // Revenus à venir : missions planifiées × taux horaire × heures de créneaux
  const plannedEarnings = missions
    .filter((m) => m.status === "planifiée")
    .reduce((sum, m) => {
      if (m.slots.length > 0 && m.hourly_rate) {
        const hours = m.slots.reduce((h, slot) => {
          return h + (new Date(slot.end).getTime() - new Date(slot.start).getTime()) / 3_600_000;
        }, 0);
        return sum + hours * parseFloat(m.hourly_rate);
      }
      return sum + (parseFloat(m.total_amount ?? "0") || 0);
    }, 0);

  // URSSAF : taux 22 % (prestations de services, auto-entrepreneur)
  const URSSAF_RATE    = 0.22;
  const totalBrut      = paidThisQuarter + pendingTotal + plannedEarnings;
  const totalAVenir    = pendingTotal + plannedEarnings;
  const urssafTotal    = totalBrut * URSSAF_RATE;
  const urssafAVenir   = totalAVenir * URSSAF_RATE;
  // Paliers cumulatifs nets (après URSSAF)
  const net1Encaisse    = paidThisQuarter * (1 - URSSAF_RATE);
  const net2AvecPending = (paidThisQuarter + pendingTotal) * (1 - URSSAF_RATE);
  const net3Total       = totalBrut * (1 - URSSAF_RATE);

  const shown = statusFilter
    ? factures.filter((facture) => facture.status === statusFilter)
    : factures;
  const suggestedNumero = buildSuggestedNumero(factures);

  if (showForm) return (
        <FactureForm page
          token={token}
          initial={editing ?? undefined}
          reuse={reusing}
          previousFactures={factures}
          missions={missions}
          profile={profile}
          suggestedNumero={editing ? undefined : suggestedNumero}
          onSave={(data) =>
            editing ? handleUpdate(editing.id, data) : handleCreate(data)
          }
          onClose={() => {
            setShowForm(false);
            setEditing(null);
            setReusing(undefined);
          }}
        />
  );

  return (
    <section className="eb-content-stagger rounded-eb-card border border-eb-layout bg-[#fffdf7] p-4">
      {/* En-tête */}
      <div className="mb-4 flex items-center justify-between">
        <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-eb-muted">Factures</p>
        <button
          type="button"
          onClick={() => { setEditing(null); setReusing(undefined); setShowForm(true); }}
          className="eb-btn-primary px-3 py-1.5 text-[12px]"
        >
          + Nouvelle facture
        </button>
      </div>

      {/* Résumé financier */}
      <div className="mb-4 rounded-eb border border-eb-layout bg-[#FBFDFF] overflow-hidden">

        {/* Ligne info encaissé — secondaire */}
        <div className="border-b border-eb-layout px-4 py-2 flex items-center gap-4 text-[10px] text-eb-muted bg-white/60">
          <span className="font-medium uppercase tracking-[0.1em]">Déjà encaissé {nextQuarterLabel} {now.getFullYear()}</span>
          <span className="font-semibold text-eb-text">{paidThisQuarter.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })} € brut</span>
          <span className="text-eb-muted/50">·</span>
          <span>net <span className="font-semibold text-eb-text">{(paidThisQuarter * (1 - URSSAF_RATE)).toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })} €</span></span>
        </div>

        {/* 3 colonnes principales — ce qui arrive */}
        <div className="grid grid-cols-[1fr_1fr_auto] divide-x divide-eb-layout">

          {/* Col 1 — ce qui arrive (brut) */}
          <div className="px-4 py-4">
            <p className="text-[10px] font-medium uppercase tracking-[0.1em] text-eb-muted mb-2">Ce que j'attends</p>
            <p className="text-[24px] font-semibold text-eb-text leading-none">
              {totalAVenir.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })} €
            </p>
            <p className="mt-1 text-[11px] text-eb-muted">brut total à recevoir</p>
            <div className="mt-3 space-y-1">
              {pendingTotal > 0 && (
                <p className="text-[11px] text-amber-600">
                  <span className="font-medium">{pendingTotal.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })} €</span>
                  <span className="text-eb-muted ml-1">factures en attente</span>
                </p>
              )}
              {plannedEarnings > 0 && (
                <p className="text-[11px] text-violet-600">
                  <span className="font-medium">{plannedEarnings.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })} €</span>
                  <span className="text-eb-muted ml-1">missions planifiées</span>
                </p>
              )}
            </div>
          </div>

          {/* Col 2 — ce que je devrai */}
          <div className="px-4 py-4">
            <p className="text-[10px] font-medium uppercase tracking-[0.1em] text-eb-primary mb-2">URSSAF à déclarer</p>
            <p className="text-[24px] font-bold text-eb-primary leading-none">
              {urssafTotal.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })} €
            </p>
            <p className="mt-1 text-[11px] text-eb-primary/70">
              avant le {nextDeadline.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}
            </p>
            <div className="mt-3 space-y-1">
              <p className="text-[11px] text-eb-muted">
                dont <span className="font-medium text-eb-text">{(paidThisQuarter * URSSAF_RATE).toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })} €</span> déjà dus (encaissé)
              </p>
              <p className="text-[11px] text-eb-muted">
                + <span className="font-medium text-eb-primary">{urssafAVenir.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })} €</span> sur ce qui arrive
              </p>
            </div>
          </div>

          {/* Col 3 — paliers cumulatifs nets */}
          <div className="bg-green-50/60 px-5 py-4 flex flex-col justify-center min-w-[180px] gap-3">
            <p className="text-[10px] font-medium uppercase tracking-[0.1em] text-green-700">Il me restera…</p>

            {/* Palier 1 — maintenant */}
            <div>
              <p className="text-[9px] uppercase tracking-[0.08em] text-green-600/70 mb-0.5">Aujourd'hui</p>
              <p className="text-[20px] font-bold text-green-700 leading-none">
                {net1Encaisse.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })} €
              </p>
              <p className="text-[9px] text-green-600/60">encaissé net</p>
            </div>

            {/* Palier 2 — + factures */}
            {pendingTotal > 0 && (
              <div className="border-t border-green-200/60 pt-2">
                <p className="text-[9px] uppercase tracking-[0.08em] text-amber-600/80 mb-0.5">+ factures réglées</p>
                <p className="text-[20px] font-bold text-green-700 leading-none">
                  {net2AvecPending.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })} €
                </p>
                <p className="text-[9px] text-green-600/60">
                  +{(pendingTotal * (1 - URSSAF_RATE)).toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })} € net
                </p>
              </div>
            )}

            {/* Palier 3 — + missions */}
            {plannedEarnings > 0 && (
              <div className="border-t border-green-200/60 pt-2">
                <p className="text-[9px] uppercase tracking-[0.08em] text-violet-600/80 mb-0.5">+ missions planifiées</p>
                <p className="text-[22px] font-bold text-green-700 leading-none">
                  {net3Total.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })} €
                </p>
                <p className="text-[9px] text-green-600/60">
                  +{(plannedEarnings * (1 - URSSAF_RATE)).toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })} € net
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {STATUS_FILTERS.map(({ value, label }) => (
          <button
            key={label}
            type="button"
            onClick={() => setStatusFilter(value)}
            className={`eb-chip cursor-pointer transition-all ${
              statusFilter === value
                ? "bg-eb-primary text-white"
                : "hover:bg-[#e5e7eb]"
            }`}
          >
            {label}
            {value && counts[value] ? (
              <span className="ml-1 opacity-70">{counts[value]}</span>
            ) : null}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="py-4 text-center text-[13px] text-eb-muted">
          Chargement...
        </p>
      ) : error ? (
        <p className="py-4 text-center text-[13px] text-eb-google">{error}</p>
      ) : shown.length === 0 ? (
        <p className="py-6 text-center text-[13px] text-eb-muted">
          {statusFilter
            ? "Aucune facture dans ce statut."
            : "Aucune facture pour l'instant."}
        </p>
      ) : (
        <div className="eb-content-stagger space-y-3">
          {shown.map((facture) => (
            <FactureCard
              key={facture.id}
              facture={facture}
              token={token}
              onElectronicUpdated={(updated) => setFactures((previous) => previous.map((entry) => entry.id === updated.id ? updated : entry))}
              onClick={() => {
                if (facture.finalized_at) return;
                setEditing(facture);
                setReusing(undefined);
                setShowForm(true);
              }}
              onReuse={() => {
                setEditing(null);
                setReusing(facture);
                setShowForm(true);
              }}
              onDelete={() => handleDelete(facture.id)}
              onDownload={() => downloadFacturePdf(facture, profile)}
              onMarkPaid={() => handleMarkPaid(facture.id)}
            />
          ))}
        </div>
      )}


    </section>
  );
}
