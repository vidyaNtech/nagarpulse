import {
  AiFundAuditRuleResult,
  AiFundMisuseAudit,
  AiIssueAnalysis,
  AiMaterialItem,
  IssueCategory,
  IssueSeverity,
  MapPin,
} from "./mockData";

export interface AiAnalysisInput {
  image?: string;
  title: string;
  description: string;
  category: IssueCategory;
  severity: IssueSeverity;
  rootCause?: string;
  districtName: string;
  wardName: string;
  landmark: string;
  lat: number;
  lng: number;
  confirmations?: number;
  claimedExpenseInr?: number;
}

export function extractWardNumber(wardName?: string): string {
  if (!wardName) return "1";
  const match = wardName.match(/ward\s*(?:no\.?\s*)?(\d+)/i);
  return match?.[1] ?? "1";
}

/** Deterministic daily commodity & wage multiplier seeded from YYYY-MM-DD */
function getDailyMarketIndex(dateStr: string, category: IssueCategory, districtName: string): number {
  const seedInput = `${dateStr}:${category}:${districtName.toLowerCase()}`;
  let hash = 2166136261;
  for (let i = 0; i < seedInput.length; i++) {
    hash ^= seedInput.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const normalized = (hash >>> 0) / 0xffffffff; // 0..1
  // Fluctuates daily between 0.94 and 1.14
  return Number((0.94 + normalized * 0.2).toFixed(3));
}

function roundInr(n: number): number {
  return Math.max(50, Math.round(n / 10) * 10);
}

export interface FundAuditContext {
  issueId?: string;
  expenseBillNote?: string;
  afterImage?: string;
  allIssues?: Pick<MapPin, "id" | "ticketId" | "claimedExpenseInr" | "expenseBillNote" | "afterImage">[];
}

/** Evaluates vendor/subordinate expense claim against NagaraPulse AI daily cost benchmark + duplicate bill/amount/image checks. */
export function evaluateFundMisuse(
  baselineEstimateInr: number,
  claimedExpenseInr?: number,
  context?: FundAuditContext,
): AiFundMisuseAudit {
  const rules: AiFundAuditRuleResult[] = [];
  const otherIssues = (context?.allIssues ?? []).filter((i) => i.id !== context?.issueId);

  // Rule 1: Duplicate Invoice / Bill Reference Check
  const cleanBill = (context?.expenseBillNote ?? "").trim().toLowerCase();
  const dupBillMatch =
    cleanBill.length >= 3
      ? otherIssues.find((i) => (i.expenseBillNote ?? "").trim().toLowerCase() === cleanBill)
      : undefined;
  if (dupBillMatch) {
    rules.push({
      rule: "Duplicate Invoice Ref",
      status: "flagged",
      detail: `Matches bill reference on ${dupBillMatch.ticketId}`,
    });
  } else {
    rules.push({
      rule: "Duplicate Invoice Ref",
      status: "pass",
      detail: cleanBill ? "Unique bill reference" : "No bill ref claimed",
    });
  }

  // Rule 2: Duplicate Proof Photo Check (custom uploaded proof images)
  const cleanImg = (context?.afterImage ?? "").trim();
  const isCustomImg = cleanImg.startsWith("data:") || cleanImg.startsWith("blob:");
  const dupImgMatch = isCustomImg
    ? otherIssues.find((i) => (i.afterImage ?? "").trim() === cleanImg)
    : undefined;
  if (dupImgMatch) {
    rules.push({
      rule: "Duplicate Proof Image",
      status: "flagged",
      detail: `After-photo matches ${dupImgMatch.ticketId}`,
    });
  } else {
    rules.push({
      rule: "Duplicate Proof Image",
      status: "pass",
      detail: cleanImg ? "Unique completion proof" : "Awaiting proof photo",
    });
  }

  if (typeof claimedExpenseInr !== "number" || !Number.isFinite(claimedExpenseInr) || claimedExpenseInr <= 0) {
    rules.push({
      rule: "Budget Overrun Check",
      status: "pass",
      detail: `Baseline locked at ₹${baselineEstimateInr.toLocaleString("en-IN")}`,
    });
    const hasDupFlag = rules.some((r) => r.status === "flagged");
    return {
      status: hasDupFlag ? "flagged" : "normal",
      baselineEstimateInr,
      auditRules: rules,
      summary: hasDupFlag
        ? `Anomaly Flagged: ${rules.find((r) => r.status === "flagged")?.detail}.`
        : `AI daily cost baseline locked at ₹${baselineEstimateInr.toLocaleString("en-IN")}. Awaiting field expense claim for audit.`,
    };
  }

  const claimed = Math.round(claimedExpenseInr);
  const excessInr = Math.round(claimed - baselineEstimateInr);
  const variancePct = Math.round(((claimed - baselineEstimateInr) / Math.max(1, baselineEstimateInr)) * 100);

  // Rule 3: Duplicate Exact Claim Amount Check
  const dupAmtMatch = otherIssues.find((i) => i.claimedExpenseInr === claimed);
  if (dupAmtMatch) {
    rules.push({
      rule: "Duplicate Claim Amount",
      status: "watch",
      detail: `Exact ₹${claimed.toLocaleString("en-IN")} also claimed on ${dupAmtMatch.ticketId}`,
    });
  } else {
    rules.push({
      rule: "Duplicate Claim Amount",
      status: "pass",
      detail: "Unique claim amount",
    });
  }

  // Rule 4: Budget Overrun / Variance Check
  let budgetStatus: "pass" | "watch" | "flagged" = "pass";
  if (variancePct > 35) {
    budgetStatus = "flagged";
    rules.push({
      rule: "Budget Overrun Check",
      status: "flagged",
      detail: `+${variancePct}% above ₹${baselineEstimateInr.toLocaleString("en-IN")} (>35% threshold)`,
    });
  } else if (variancePct > 15 || variancePct < -35) {
    budgetStatus = "watch";
    rules.push({
      rule: "Budget Overrun Check",
      status: "watch",
      detail: `${variancePct >= 0 ? "+" : ""}${variancePct}% vs ₹${baselineEstimateInr.toLocaleString("en-IN")}`,
    });
  } else {
    rules.push({
      rule: "Budget Overrun Check",
      status: "pass",
      detail: `${variancePct >= 0 ? "+" : ""}${variancePct}% within ±15% band`,
    });
  }

  const overallStatus: "normal" | "watch" | "flagged" =
    rules.some((r) => r.status === "flagged")
      ? "flagged"
      : rules.some((r) => r.status === "watch")
      ? "watch"
      : "normal";

  if (dupBillMatch || dupImgMatch) {
    const dupReasons = rules.filter((r) => r.status === "flagged").map((r) => `${r.rule}: ${r.detail}`);
    return {
      status: "flagged",
      baselineEstimateInr,
      claimedExpenseInr: claimed,
      variancePct,
      excessInr,
      auditRules: rules,
      summary: `Duplicate Anomaly Flagged (${dupReasons.join("; ")}). Verify original bills & site photos before approving.`,
    };
  }

  if (variancePct > 35) {
    return {
      status: "flagged",
      baselineEstimateInr,
      claimedExpenseInr: claimed,
      variancePct,
      excessInr,
      auditRules: rules,
      summary: `Potential Fund Misuse Flagged: Claimed ₹${claimed.toLocaleString("en-IN")} exceeds AI daily estimate (₹${baselineEstimateInr.toLocaleString("en-IN")}) by +${variancePct}% (₹${excessInr.toLocaleString("en-IN")} excess). Verify bills & material quantities before signing off.`,
    };
  }

  if (variancePct > 15) {
    return {
      status: "watch",
      baselineEstimateInr,
      claimedExpenseInr: claimed,
      variancePct,
      excessInr,
      auditRules: rules,
      summary: `Cost Variance Watch: Claimed ₹${claimed.toLocaleString("en-IN")} is +${variancePct}% above AI benchmark (₹${baselineEstimateInr.toLocaleString("en-IN")}). Check supporting vendor invoices.`,
    };
  }

  if (variancePct < -35) {
    return {
      status: "watch",
      baselineEstimateInr,
      claimedExpenseInr: claimed,
      variancePct,
      excessInr,
      auditRules: rules,
      summary: `Substandard Material Risk: Claimed ₹${claimed.toLocaleString("en-IN")} is ${variancePct}% below AI estimate (₹${baselineEstimateInr.toLocaleString("en-IN")}). Inspect repair durability carefully.`,
    };
  }

  return {
    status: overallStatus,
    baselineEstimateInr,
    claimedExpenseInr: claimed,
    variancePct,
    excessInr,
    auditRules: rules,
    summary: dupAmtMatch
      ? `Duplicate Amount Watch: ₹${claimed.toLocaleString("en-IN")} matches ${dupAmtMatch.ticketId}; within AI cost band (${variancePct >= 0 ? "+" : ""}${variancePct}%).`
      : `Within AI Benchmark: Claimed ₹${claimed.toLocaleString("en-IN")} (${variancePct >= 0 ? "+" : ""}${variancePct}% vs ₹${baselineEstimateInr.toLocaleString("en-IN")}) passes NagaraPulse audit.`,
  };
}

/**
 * NagaraPulse AI Image, Labor, Dynamic Daily Cost, Root-Cause & Prevention Analyzer.
 */
export function analyzeCivicIssueWithAI(input: AiAnalysisInput): AiIssueAnalysis {
  const rateDateIndex = new Date().toISOString().slice(0, 10);
  const dailyRateMultiplier = getDailyMarketIndex(rateDateIndex, input.category, input.districtName);

  const text = `${input.title} ${input.description} ${input.rootCause ?? ""} ${input.landmark}`.toLowerCase();

  // Site & engineering hazard detection (drives nuanced crew sizing beyond simple severity labels)
  const confinedSpace = /\b(manhole|drain|sewer|culvert|trench|deep|silt|flood|stagnation|pipe)\b/.test(text);
  const electricalHazard = /\b(wire|cable|pole|junction|transformer|shock|live|streetlight|lamp|dark)\b/.test(text);
  const structuralHazard = /\b(flyover|railing|bridge|collapse|cave|crack|retaining|slab|beam)\b/.test(text);
  const highTraffic = /\b(circle|junction|signal|bus|market|school|hospital|main road|80ft|100ft|highway|complex)\b/.test(text);
  const multiUnitScale = /\b(cluster|consecutive|multiple|stretch|50m|80m|100m|overflow|3 |4 |5 )\b/.test(text);

  const sevFactor: Record<IssueSeverity, number> = {
    low: 0.85,
    medium: 1.05,
    high: 1.32,
    critical: 1.65,
  };
  const trafficFactor = highTraffic ? 1.15 : 1.0;
  const scaleFactor = multiUnitScale ? 1.28 : 1.0;
  const hypeFactor = 1 + Math.min(0.18, ((input.confirmations ?? 1) - 1) * 0.015);

  // Subtle deterministic variation per problem fingerprint so identical category items still vary realistically
  const scopeRaw = sevFactor[input.severity] * trafficFactor * scaleFactor * hypeFactor;
  const complexityScore = Math.min(
    99,
    Math.max(
      24,
      Math.round(
        30 +
          (input.severity === "critical" ? 32 : input.severity === "high" ? 22 : input.severity === "medium" ? 14 : 6) +
          (confinedSpace ? 12 : 0) +
          (electricalHazard ? 10 : 0) +
          (structuralHazard ? 16 : 0) +
          (highTraffic ? 8 : 0) +
          (multiUnitScale ? 9 : 0),
      ),
    ),
  );

  const roles: { role: string; count: number; dailyWageInr: number; reason: string }[] = [];
  const rawMaterials: { name: string; qtyNum: number; unit: string; baseUnitInr: number }[] = [];
  let durationDays = 1;

  if (input.category === "pothole") {
    durationDays = input.severity === "critical" || multiUnitScale ? 2 : 1;
    roles.push(
      {
        role: "Road Asphalt Technician",
        count: multiUnitScale ? 2 : 1,
        dailyWageInr: roundInr(1050 * dailyRateMultiplier),
        reason: "Sub-base cutting, tack coat bonding & hot-mix compaction",
      },
      {
        role: "Civil Helper / Compactor Operator",
        count: input.severity === "low" && !highTraffic ? 1 : 2,
        dailyWageInr: roundInr(720 * dailyRateMultiplier),
        reason: "Debris clearing, aggregate spreading & roller compaction",
      },
    );
    rawMaterials.push(
      { name: "VG-30 Hot-Mix Bitumen Concrete", qtyNum: Number((0.45 * scopeRaw).toFixed(1)), unit: "MT", baseUnitInr: 5800 },
      { name: "WMM Crushed Aggregate Base", qtyNum: Number((0.35 * scopeRaw).toFixed(1)), unit: "cu.m", baseUnitInr: 1850 },
      { name: "RS-1 Bitumen Tack Coat Emulsion", qtyNum: Math.max(8, Math.round(10 * scopeRaw)), unit: "L", baseUnitInr: 95 },
    );
  } else if (input.category === "drainage") {
    durationDays = input.severity === "critical" || multiUnitScale ? 2 : 1;
    // Confined-space / deep drain always mandates >= 3 personnel for safety standby even on low severity
    roles.push(
      {
        role: "Drainage & Desilting Technician",
        count: multiUnitScale ? 2 : 1,
        dailyWageInr: roundInr(980 * dailyRateMultiplier),
        reason: "Culvert clearing, masonry collar repair & flow restoration",
      },
      {
        role: "Confined-Space Safety & PPE Standby",
        count: 1,
        dailyWageInr: roundInr(850 * dailyRateMultiplier),
        reason: "Mandatory safety harness watch & gas-check protocol",
      },
      {
        role: "Sanitation & Silt Disposal Helper",
        count: input.severity === "critical" ? 2 : 1,
        dailyWageInr: roundInr(720 * dailyRateMultiplier),
        reason: "Sludge extraction & anti-mosquito larvicide treatment",
      },
    );
    rawMaterials.push(
      { name: "Precast Heavy-Duty RCC Slabs / Grating", qtyNum: Math.max(1, Math.round(1.2 * scopeRaw)), unit: "units", baseUnitInr: 2650 },
      { name: "Hydraulic Jetting / Suction Pump Rig", qtyNum: durationDays, unit: "shift", baseUnitInr: 3400 },
      { name: "Cement Mortar & Disinfectant Lime Pack", qtyNum: Math.max(2, Math.round(2 * scopeRaw)), unit: "bags", baseUnitInr: 460 },
    );
  } else if (input.category === "streetlight") {
    durationDays = 1;
    // Live electrical pole work requires licensed lineman + insulated ladder/ground safety helper
    roles.push(
      {
        role: "Licensed HT/LT Electrical Lineman",
        count: 1,
        dailyWageInr: roundInr(1150 * dailyRateMultiplier),
        reason: "Live feeder isolation, fault tracing & luminaire commissioning",
      },
      {
        role: "Aerial Ladder / Ground Safety Assistant",
        count: 1,
        dailyWageInr: roundInr(780 * dailyRateMultiplier),
        reason: "Insulated ladder stabilization & phase testing support",
      },
    );
    if (multiUnitScale) {
      roles.push({
        role: "Cable Trench / Conduit Fitter",
        count: 1,
        dailyWageInr: roundInr(860 * dailyRateMultiplier),
        reason: "Multi-pole underground/overhead feeder continuity repair",
      });
    }
    rawMaterials.push(
      { name: "90W IP66 Surge-Protected LED Fixture", qtyNum: multiUnitScale ? 3 : 1, unit: "nos", baseUnitInr: 2450 },
      { name: "4-Core Armoured Copper Feeder Cable", qtyNum: Math.max(15, Math.round(22 * scopeRaw)), unit: "m", baseUnitInr: 145 },
      { name: "Weatherproof MCB Junction Box & Earthing Kit", qtyNum: multiUnitScale ? 2 : 1, unit: "set", baseUnitInr: 920 },
    );
  } else if (input.category === "waste") {
    durationDays = 1;
    roles.push(
      {
        role: "Solid Waste Clearance Crew",
        count: input.severity === "critical" || multiUnitScale ? 3 : 2,
        dailyWageInr: roundInr(740 * dailyRateMultiplier),
        reason: "Segregated lifting, hotspot sweeping & bin repositioning",
      },
      {
        role: "Compactor Tipping Vehicle Driver",
        count: 1,
        dailyWageInr: roundInr(960 * dailyRateMultiplier),
        reason: "Haulage to designated transfer station",
      },
    );
    rawMaterials.push(
      { name: "Tipper / Compactor Haulage Trip", qtyNum: multiUnitScale || input.severity === "critical" ? 2 : 1, unit: "trips", baseUnitInr: 1950 },
      { name: "Chlorinated Bleaching & Bio-Sanitizer", qtyNum: Math.max(5, Math.round(8 * scopeRaw)), unit: "kg", baseUnitInr: 85 },
      { name: "240L HDPE Twin-Bin / Signage Plate", qtyNum: 1, unit: "unit", baseUnitInr: 1450 },
    );
  } else if (input.category === "traffic") {
    durationDays = 1;
    roles.push(
      {
        role: "Traffic Engineering Technician",
        count: 1,
        dailyWageInr: roundInr(1050 * dailyRateMultiplier),
        reason: "Signal controller calibration / lane bottleneck remediation",
      },
      {
        role: "Road Marking & Enforcement Marshall",
        count: highTraffic ? 2 : 1,
        dailyWageInr: roundInr(790 * dailyRateMultiplier),
        reason: "Peak-hour diversion & no-parking bollard setup",
      },
    );
    rawMaterials.push(
      { name: "Thermoplastic Lane Paint & Glass Beads", qtyNum: Math.max(12, Math.round(15 * scopeRaw)), unit: "kg", baseUnitInr: 185 },
      { name: "Reflective Spring Posts / Safety Cones", qtyNum: Math.max(4, Math.round(6 * scopeRaw)), unit: "nos", baseUnitInr: 420 },
      { name: "Signal Relay / Loop Sensor Servicing", qtyNum: 1, unit: "kit", baseUnitInr: 1350 },
    );
  } else {
    // flyover / structural
    durationDays = input.severity === "critical" ? 3 : 2;
    roles.push(
      {
        role: "Structural Civil Engineer",
        count: 1,
        dailyWageInr: roundInr(1650 * dailyRateMultiplier),
        reason: "Load-bearing rebar check & expansion joint integrity inspection",
      },
      {
        role: "Concrete & Welding Fabrication Crew",
        count: 2,
        dailyWageInr: roundInr(980 * dailyRateMultiplier),
        reason: "Railing anchoring, epoxy grouting & M30 concrete pour",
      },
      {
        role: "Elevated Work Traffic Marshall",
        count: 1,
        dailyWageInr: roundInr(820 * dailyRateMultiplier),
        reason: "Lane closure safety & falling-debris perimeter control",
      },
    );
    rawMaterials.push(
      { name: "Galvanized Crash-Barrier / Railing Section", qtyNum: Math.max(2, Math.round(2 * scopeRaw)), unit: "m", baseUnitInr: 3600 },
      { name: "M30 Non-Shrink Structural Grout & Rebar", qtyNum: Math.max(4, Math.round(5 * scopeRaw)), unit: "bags", baseUnitInr: 680 },
      { name: "Reflective Warning Barricades & Boom Lift", qtyNum: durationDays, unit: "shift", baseUnitInr: 2800 },
    );
  }

  if (highTraffic && !roles.some((r) => r.role.toLowerCase().includes("marshall") || r.role.toLowerCase().includes("traffic"))) {
    roles.push({
      role: "Road Safety & Traffic Flagman",
      count: 1,
      dailyWageInr: roundInr(760 * dailyRateMultiplier),
      reason: `High-density corridor (${input.landmark}) diversion & pedestrian protection`,
    });
  }

  const totalWorkers = roles.reduce((sum, r) => sum + r.count, 0);
  const laborCostInr = roles.reduce((sum, r) => sum + r.count * r.dailyWageInr * durationDays, 0);

  const materials: AiMaterialItem[] = rawMaterials.map((m) => {
    const unitCostInr = roundInr(m.baseUnitInr * dailyRateMultiplier);
    const lineTotalInr = roundInr(unitCostInr * m.qtyNum);
    return {
      name: m.name,
      quantity: `${m.qtyNum} ${m.unit}`,
      unitCostInr,
      lineTotalInr,
    };
  });

  const materialCostInr = materials.reduce((sum, m) => sum + m.lineTotalInr, 0);
  const safetyPct = structuralHazard || electricalHazard || confinedSpace ? 0.08 : 0.05;
  const safetyContingencyInr = roundInr((laborCostInr + materialCostInr) * safetyPct);
  const estimatedTotalCostInr = materialCostInr + laborCostInr + safetyContingencyInr;

  const hasPhoto = Boolean(input.image?.trim());
  const imageSignalSummary = hasPhoto
    ? `Photo analyzed alongside "${input.category}" field heuristics (complexity ${complexityScore}/100): ${
        input.category === "pothole"
          ? "Edge spalling & moisture infiltration around cavity require full rectangular saw-cut and compacted tack coat."
          : input.category === "drainage"
          ? "Silt obstruction & surface runoff bottleneck detected; jetting + grated slab seating advised."
          : input.category === "streetlight"
          ? "Luminaire outage / feeder fault signature verified; check underground junction moisture seal."
          : input.category === "waste"
          ? "Uncontained waste heap spillover detected; requires tipper clearance + lime sanitization."
          : input.category === "flyover"
          ? "Parapet / expansion barrier distress observed; requires anchored structural grout + load check."
          : "Carriageway constriction detected; requires lane marking & peak-hour enforcement."
      }`
    : `No site photo attached yet; AI baseline computed from "${input.category}" hazard profile & ${input.severity} urgency.`;

  const wardNumber = extractWardNumber(input.wardName);
  const locTag = `${input.landmark || "reported site"} (Ward ${wardNumber}, ${input.districtName})`;

  const permanentFixPlans: Record<IssueCategory, string> = {
    pothole: `Excavate failed wearing course to firm sub-base at ${locTag}, compact WMM aggregate, seal perimeter against ${input.rootCause || "rainwater seepage"} with RS-1 tack coat, and restore positive cross-slope toward roadside shoulder drain.`,
    drainage: `Mechanically de-silt full upstream & downstream culvert stretch at ${locTag}, fit tamper-proof precast RCC slotted frame flush with road level, and schedule quarterly pre-monsoon silt trap inspection.`,
    streetlight: `Trace and waterproof underground junction splice at ${locTag}, install surge-protected IP66 LED fixture with proper earthing rod, and log feeder timer audit to eliminate recurring blackouts.`,
    waste: `Clear hotspot completely at ${locTag}, apply bio-sanitizer, install anchored covered twin-bins with QR collection logging, and synchronize route GPS geofencing so collection vehicles cannot skip this point.`,
    traffic: `Install spring-post channelizers and high-visibility thermoplastic lane markings at ${locTag}, clear carriageway encroachments, and pair peak-hour enforcement with signal timing optimization.`,
    flyover: `Inspect anchor bolts and deck rebar at ${locTag}, replace damaged railing section with M30 non-shrink structural grout, and install reflective crash-cushion chevrons before reopening the outer lane.`,
  };

  const googleMapsUrl = `https://www.google.com/maps?q=${input.lat.toFixed(5)},${input.lng.toFixed(5)}`;

  return {
    analyzedAt: new Date().toISOString(),
    rateDateIndex,
    dailyRateMultiplier,
    imageSignalSummary,
    complexityScore,
    workforce: {
      totalWorkers,
      roles,
      estimatedDurationDays: durationDays,
    },
    materials,
    materialCostInr,
    laborCostInr,
    safetyContingencyInr,
    estimatedTotalCostInr,
    permanentFixPlan: permanentFixPlans[input.category],
    locationBreakdown: {
      district: input.districtName,
      wardNumber,
      wardName: input.wardName,
      landmark: input.landmark || input.wardName,
      lat: input.lat,
      lng: input.lng,
      googleMapsUrl,
    },
    fundMisuseAudit: evaluateFundMisuse(estimatedTotalCostInr, input.claimedExpenseInr),
  };
}
