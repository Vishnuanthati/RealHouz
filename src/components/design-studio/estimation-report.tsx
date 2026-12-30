'use client';
import { MaterialLink } from '../materials/client';

import { useEffect, useState } from 'react';
import {
  Calculator,
  CalendarClock,
  CheckCircle2,
  HardHat,
  Info,
  Package,
  RotateCcw,
  TrendingUp,
} from 'lucide-react';
import type {
  BudgetTier,
  ConstructionEstimate,
  ConstructionTimelineReport,
} from '@/lib/design-studio';

function formatInr(value: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(value));
}

function useAnimatedNumber(target: number, durationMs = 420): number {
  const [display, setDisplay] = useState(target);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setDisplay(target);
      return;
    }
    const startVal = display;
    if (startVal === target) return;
    let raf = 0;
    const startTime = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(startVal + (target - startVal) * eased));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target]);

  return display;
}

export default function EstimationReport({
  tier,
  onChangeTier,
  estimate,
  customRates,
  onChangeRate,
  onResetRates,
  timeline,
  startDate,
  onChangeStartDate,
  weatherBufferDays,
  onChangeWeatherBuffer,
  workforceFactor,
  onChangeWorkforceFactor,
}: {
  tier: BudgetTier;
  onChangeTier: (t: BudgetTier) => void;
  estimate: ConstructionEstimate;
  customRates: Record<string, number>;
  onChangeRate: (id: string, val: number) => void;
  onResetRates: () => void;
  timeline: ConstructionTimelineReport;
  startDate: string;
  onChangeStartDate: (s: string) => void;
  weatherBufferDays: number;
  onChangeWeatherBuffer: (d: number) => void;
  workforceFactor: number;
  onChangeWorkforceFactor: (f: number) => void;
}) {
  const [selectedPhaseId, setSelectedPhaseId] = useState<string>(timeline.phases[0]?.id ?? 'planning');

  const animTotalCost = useAnimatedNumber(estimate.totalEstimatedCostInr);
  const animMaterialCost = useAnimatedNumber(estimate.totalMaterialCostInr);
  const animLabourCost = useAnimatedNumber(estimate.totalLabourCostInr);
  const animInteriorCost = useAnimatedNumber(estimate.interiorDesignCostInr);
  const animExtraCost = useAnimatedNumber(estimate.additionalExpensesInr);
  const animPerSqFt = useAnimatedNumber(estimate.costPerSqFtInr);

  const selectedPhase =
    timeline.phases.find((p) => p.id === selectedPhaseId) ?? timeline.phases[0];
  const overBudget = estimate.budgetDeltaInr < 0;

  return (
    <div className="space-y-8">
      {/* 1. Construction Tier Selector & Dynamic Cost Summary */}
      <div className="rounded-3xl border border-[#E6DEC8] bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-4 border-b border-[#E6DEC8] pb-5 md:flex-row md:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#926C15]">
              <Calculator size={13} /> Dynamic Construction Cost Estimation
            </span>
            <h3 className="mt-1 text-2xl font-semibold text-[#1C1710]">
              Smart Cost, Material &amp; Workforce Report
            </h3>
            <p className="mt-1 text-xs text-[#6B5E48]">
              Recalculates automatically when design dimensions, floors, materials, or tier change.
            </p>
          </div>

          <div
            role="group"
            aria-label="Construction budget category"
            className="inline-flex rounded-xl border border-[#E6DEC8] bg-[#FFFFFF] p-1"
          >
            {(['Economy', 'Standard', 'Premium'] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => onChangeTier(option)}
                className={`rounded-lg px-4 py-2 text-xs font-semibold transition ${
                  tier === option
                    ? 'bg-[#926C15] text-white shadow-xs'
                    : 'text-[#1C1710] hover:text-[#926C15]'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
        </div>

        {/* Cost Summary KPI Grid */}
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-2xl border border-[#926C15]/30 bg-[#926C15] p-5 text-white">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#E6DEC8]">
              Total Estimated Construction Cost
            </span>
            <div className="mt-2 text-3xl font-bold tabular-nums">
              {formatInr(animTotalCost)}
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-[#E6DEC8]">
              <span>Cost per sq ft</span>
              <strong className="text-white tabular-nums">{formatInr(animPerSqFt)} / sq ft</strong>
            </div>
          </div>

          <div className="rounded-2xl border border-[#E6DEC8] bg-[#FFFFFF]/75 p-5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6B5E48]">
              Budget Comparison
            </span>
            <div
              className={`mt-2 text-2xl font-bold tabular-nums ${
                overBudget ? 'text-[#C6422F]' : 'text-[#926C15]'
              }`}
            >
              {overBudget
                ? `Exceeded by ${formatInr(Math.abs(estimate.budgetDeltaInr))}`
                : `Remaining ${formatInr(estimate.budgetDeltaInr)}`}
            </div>
            <div className="mt-2 text-xs text-[#6B5E48]">
              Target Budget: <strong>{formatInr(estimate.budgetTargetInr)}</strong>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-2xl border border-[#E6DEC8] bg-white p-4">
            <div>
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#6B5E48]">
                Material Cost
              </span>
              <strong className="mt-1 block text-sm font-bold text-[#1C1710] tabular-nums">
                {formatInr(animMaterialCost)}
              </strong>
            </div>
            <div>
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#6B5E48]">
                Labour Cost
              </span>
              <strong className="mt-1 block text-sm font-bold text-[#1C1710] tabular-nums">
                {formatInr(animLabourCost)}
              </strong>
            </div>
            <div>
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#6B5E48]">
                Interior Design
              </span>
              <strong className="mt-1 block text-sm font-bold text-[#1C1710] tabular-nums">
                {formatInr(animInteriorCost)}
              </strong>
            </div>
            <div>
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#6B5E48]">
                MEP, Tax &amp; Buffer
              </span>
              <strong className="mt-1 block text-sm font-bold text-[#1C1710] tabular-nums">
                {formatInr(animExtraCost)}
              </strong>
            </div>
          </div>
        </div>

        {/* Price Source & Assumptions */}
        <div className="mt-5 rounded-2xl border border-[#E6DEC8] bg-[#FFFFFF]/55 p-4 text-xs text-[#4F4535]">
          <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-[#1C1710]">
            <span className="inline-flex items-center gap-1.5">
              <Info size={14} className="text-[#926C15]" />
              Price Source: {estimate.priceSource}
            </span>
            <span>Benchmark Reference Date: {estimate.lastUpdated}</span>
          </div>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {estimate.assumptions.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </div>
      </div>

      <MaterialLink requirements={estimate.materials} />
      {/* 2. Construction Material Estimation Table (Configurable Rates) */}
      <div className="rounded-3xl border border-[#E6DEC8] bg-white p-6 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#926C15]">
              <Package size={13} /> Material Schedule (14 Core Categories)
            </span>
            <h3 className="mt-1 text-xl font-semibold text-[#1C1710]">
              Construction Material Estimation
            </h3>
          </div>
          {Object.keys(customRates).length > 0 && (
            <button
              type="button"
              onClick={onResetRates}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6DEC8] px-3 py-1.5 text-xs font-semibold text-[#926C15] hover:border-[#926C15]"
            >
              <RotateCcw size={13} />
              Reset Unit Prices
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E6DEC8] bg-[#FFFFFF]/70 text-[11px] uppercase tracking-wider text-[#4F4535]">
                <th className="px-3 py-3 font-semibold">Material Name</th>
                <th className="px-3 py-3 font-semibold">Required Quantity</th>
                <th className="px-3 py-3 font-semibold">Unit</th>
                <th className="px-3 py-3 font-semibold">Estimated Unit Price (₹)</th>
                <th className="px-3 py-3 font-semibold text-right">Total Estimated Cost (₹)</th>
              </tr>
            </thead>
            <tbody>
              {estimate.materials.map((m) => (
                <tr key={m.id} className="border-b border-[#E6DEC8]/55 hover:bg-[#FFFFFF]/35">
                  <td className="px-3 py-2.5 font-semibold text-[#1C1710]">{m.name}</td>
                  <td className="px-3 py-2.5 tabular-nums text-[#4F4535]">
                    {m.quantity.toLocaleString('en-IN')}
                  </td>
                  <td className="px-3 py-2.5 text-[#6B5E48]">{m.unit}</td>
                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min="1"
                      aria-label={`${m.name} unit price`}
                      value={m.unitPriceInr}
                      onChange={(e) => onChangeRate(m.id, Math.max(1, Number(e.target.value) || 1))}
                      className="!min-h-0 !w-28 rounded-lg border border-[#E6DEC8] bg-white !px-2.5 !py-1 text-xs tabular-nums"
                    />
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-[#1C1710]">
                    {formatInr(m.totalCostInr)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 3. Workforce Estimation Table */}
      <div className="rounded-3xl border border-[#E6DEC8] bg-white p-6 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#926C15]">
              <HardHat size={13} /> Crew &amp; Trades Allocation
            </span>
            <h3 className="mt-1 text-xl font-semibold text-[#1C1710]">
              Workforce Estimation ({estimate.totalLabourDays.toLocaleString('en-IN')} person-days)
            </h3>
          </div>
          <span className="rounded-full bg-[#FFFFFF] px-3 py-1 text-xs font-semibold text-[#926C15]">
            Total Labour Cost: {formatInr(estimate.totalLabourCostInr)}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#E6DEC8] bg-[#FFFFFF]/70 text-[11px] uppercase tracking-wider text-[#4F4535]">
                <th className="px-3 py-3 font-semibold">Trade / Role</th>
                <th className="px-3 py-3 font-semibold">Construction Phase Focus</th>
                <th className="px-3 py-3 font-semibold">Workers</th>
                <th className="px-3 py-3 font-semibold">Working Days</th>
                <th className="px-3 py-3 font-semibold">Daily Wage (₹)</th>
                <th className="px-3 py-3 font-semibold text-right">Total Labour Cost</th>
              </tr>
            </thead>
            <tbody>
              {estimate.workforce.map((w) => (
                <tr key={w.trade} className="border-b border-[#E6DEC8]/55 hover:bg-[#FFFFFF]/35">
                  <td className="px-3 py-2.5 font-semibold text-[#1C1710]">{w.trade}</td>
                  <td className="px-3 py-2.5 text-[#6B5E48]">{w.phaseFocus}</td>
                  <td className="px-3 py-2.5 tabular-nums">{w.workers}</td>
                  <td className="px-3 py-2.5 tabular-nums">{w.workingDays} days</td>
                  <td className="px-3 py-2.5 tabular-nums">{formatInr(w.dailyWageInr)}</td>
                  <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-[#1C1710]">
                    {formatInr(w.totalCostInr)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* 4. Construction Time Estimation: 13 Phases Interactive Gantt Chart & Animated Timeline */}
      <div className="rounded-3xl border border-[#E6DEC8] bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-4 border-b border-[#E6DEC8] pb-5 md:flex-row md:items-end">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#926C15]">
              <CalendarClock size={13} /> 13-Phase Construction Schedule
            </span>
            <h3 className="mt-1 text-2xl font-semibold text-[#1C1710]">
              Estimated Duration: {timeline.totalDurationDays} Days (~{timeline.totalDurationMonths} Months)
            </h3>
            <p className="mt-1 text-xs text-[#6B5E48]">
              {timeline.startDate} → {timeline.completionDate} · Includes {timeline.weatherBufferDays} days weather allowance
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <label className="!mb-0 text-[11px]">
              Start Date
              <input
                type="date"
                value={startDate}
                onChange={(e) => onChangeStartDate(e.target.value)}
                className="!min-h-0 !py-1.5 text-xs"
              />
            </label>
            <label className="!mb-0 text-[11px]">
              Weather Buffer (days)
              <input
                type="number"
                min="0"
                max="90"
                value={weatherBufferDays}
                onChange={(e) => onChangeWeatherBuffer(Math.max(0, Number(e.target.value) || 0))}
                className="!min-h-0 !py-1.5 text-xs"
              />
            </label>
            <label className="!mb-0 text-[11px]">
              Crew Availability
              <select
                value={workforceFactor}
                onChange={(e) => onChangeWorkforceFactor(Number(e.target.value))}
                className="!min-h-0 !py-1.5 text-xs"
              >
                <option value={0.85}>Lean Crew (0.85×)</option>
                <option value={1}>Standard Crew (1.0×)</option>
                <option value={1.25}>Accelerated Crew (1.25×)</option>
              </select>
            </label>
          </div>
        </div>

        {/* Interactive Gantt Chart */}
        <div className="mt-6 space-y-2.5">
          {timeline.phases.map((phase) => {
            const leftPct = (phase.startOffsetDays / Math.max(1, timeline.totalDurationDays)) * 100;
            const widthPct = Math.max(
              3,
              (phase.durationDays / Math.max(1, timeline.totalDurationDays)) * 100
            );
            const active = selectedPhase?.id === phase.id;

            return (
              <button
                key={phase.id}
                type="button"
                onClick={() => setSelectedPhaseId(phase.id)}
                className={`grid w-full grid-cols-1 items-center gap-2 rounded-xl border px-3 py-2.5 text-left transition md:grid-cols-12 ${
                  active
                    ? 'border-[#926C15] bg-[#FFFFFF]/75'
                    : 'border-[#E6DEC8]/70 bg-white hover:border-[#926C15]/50'
                }`}
              >
                <div className="md:col-span-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#1C1710]">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#926C15] text-[10px] text-white">
                      {phase.order}
                    </span>
                    <span className="truncate">{phase.name}</span>
                  </div>
                  <div className="mt-0.5 pl-7 text-[11px] text-[#6B5E48]">
                    {phase.startDate} → {phase.endDate} · {phase.workforceCount} crew
                  </div>
                </div>

                <div className="relative h-6 overflow-hidden rounded-full bg-[#FFFFFF] md:col-span-6">
                  <div
                    className="absolute bottom-0.5 top-0.5 flex items-center justify-center rounded-full bg-gradient-to-r from-[#926C15] to-[#DBB42C] px-2 text-[10px] font-bold text-white shadow-xs transition-all duration-500"
                    style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                  >
                    {phase.durationDays}d
                  </div>
                </div>

                <div className="text-right text-xs font-semibold tabular-nums text-[#1C1710] md:col-span-2">
                  {formatInr(phase.estimatedCostInr)}
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected Phase Inspector */}
        {selectedPhase && (
          <div className="mt-5 grid grid-cols-1 gap-4 rounded-2xl border border-[#E6DEC8] bg-[#FFFFFF]/55 p-4 sm:grid-cols-4">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#926C15]">
                Selected Phase
              </span>
              <div className="mt-1 text-sm font-semibold text-[#1C1710]">
                {selectedPhase.order}. {selectedPhase.name}
              </div>
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#6B5E48]">
                Schedule Window
              </span>
              <div className="mt-1 text-xs font-medium text-[#1C1710]">
                {selectedPhase.startDate} to {selectedPhase.endDate} ({selectedPhase.durationDays} days)
              </div>
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#6B5E48]">
                Workforce &amp; Cost
              </span>
              <div className="mt-1 text-xs font-medium text-[#1C1710]">
                {selectedPhase.workforceCount} workers · {formatInr(selectedPhase.estimatedCostInr)}
              </div>
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#6B5E48]">
                Dependencies
              </span>
              <div className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-[#1C1710]">
                <CheckCircle2 size={13} className="text-[#926C15]" />
                {selectedPhase.dependencies.length
                  ? selectedPhase.dependencies.join(', ')
                  : 'Initial milestone'}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
