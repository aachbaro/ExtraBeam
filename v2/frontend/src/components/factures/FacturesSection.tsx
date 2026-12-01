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
  const URSSAF_RATE = 0.22;
  const urssafEncaisse = paidThisQuarter * URSSAF_RATE;
  const urssafPending  = pendingTotal * URSSAF_RATE;
  const urssafPlanned  = plannedEarnings * URSSAF_RATE;
  const urssafTotal    = (paidThisQuarter + pendingTotal + plannedEarnings) * URSSAF_RATE;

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
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <p className="text-[12px] font-medium uppercase tracking-[0.12em] text-eb-muted">
            Factures
          </p>
          {pendingTotal > 0 && (
            <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
              {pendingTotal.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € en attente
            </span>
          )}
          {plannedEarnings > 0 && (
            <span className="rounded-full bg-violet-50 px-2.5 py-0.5 text-[11px] font-semibold text-violet-700">
              {plannedEarnings.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} € à venir
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setReusing(undefined);
            setShowForm(true);
          }}
          className="eb-btn-primary px-3 py-1.5 text-[12px]"
        >
          + Nouvelle facture
        </button>
      </div>

      {/* Bloc URSSAF */}
      <div className="mb-4 rounded-eb border border-eb-layout bg-[#FBFDFF] p-3">
        <div className="mb-2 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-eb-muted">
              URSSAF — {nextQuarterLabel} {now.getFullYear()}
            </p>
            <p className="mt-0.5 text-[10px] text-eb-muted">
              Taux 22 % · à déclarer avant le{" "}
              {nextDeadline.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" })}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-eb-muted">Total estimé</p>
            <p className="text-[16px] font-bold text-eb-text">
              {urssafTotal.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €
            </p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-eb border border-eb-layout bg-white p-2 text-center">
            <p className="text-[10px] text-eb-muted">Encaissé ce trimestre</p>
            <p className="text-[13px] font-semibold text-eb-text">
              {urssafEncaisse.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €
            </p>
            <p className="text-[9px] text-eb-muted">
              sur {paidThisQuarter.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })} € CA
            </p>
          </div>
          <div className="rounded-eb border border-amber-100 bg-amber-50 p-2 text-center">
            <p className="text-[10px] text-amber-600">En attente de paiement</p>
            <p className="text-[13px] font-semibold text-amber-700">
              {urssafPending.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €
            </p>
            <p className="text-[9px] text-amber-500">
              sur {pendingTotal.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })} € CA
            </p>
          </div>
          <div className="rounded-eb border border-violet-100 bg-violet-50 p-2 text-center">
            <p className="text-[10px] text-violet-600">Missions planifiées</p>
            <p className="text-[13px] font-semibold text-violet-700">
              {urssafPlanned.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €
            </p>
            <p className="text-[9px] text-violet-500">
              sur {plannedEarnings.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: 0 })} € CA
            </p>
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
