import { NextRequest, NextResponse } from "next/server";
import type { CitizenAccount } from "@/lib/citizenRegistry";
import { normalizePhone10 } from "@/lib/civicScore";
import { KARNATAKA_DISTRICTS } from "@/lib/karnatakaData";
import { mutateSharedBlob, readSharedBlob } from "@/lib/serverSharedStore";

export const dynamic = "force-dynamic";

const PROFILES_BLOB_KEY = "nagarpulse_shared_profiles_v1";

export interface AuthorityProfileOverride {
  empId: string;
  name?: string;
  mobile?: string;
  districtId?: string;
  districtName?: string;
  wardId?: string;
  wardName?: string;
  assignedWards?: string[];
  password?: string;
  initials?: string;
  updatedAt: string;
}

interface SharedProfilesState {
  citizens: Array<CitizenAccount & { updatedAt?: string }>;
  authorities: Record<string, AuthorityProfileOverride>;
  updatedAt: string;
}

function emptyProfiles(): SharedProfilesState {
  return {
    citizens: [],
    authorities: {},
    updatedAt: new Date(0).toISOString(),
  };
}

function computeInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("")
      .slice(0, 2) || "NP"
  );
}

export async function GET(req: NextRequest) {
  try {
    const state = await readSharedBlob<SharedProfilesState>(PROFILES_BLOB_KEY, emptyProfiles);
    const role = req.nextUrl.searchParams.get("role");
    const mobile = req.nextUrl.searchParams.get("mobile");
    const empId = req.nextUrl.searchParams.get("empId");

    if (role === "citizen" && mobile) {
      const norm = normalizePhone10(mobile);
      const found = state.citizens.find((c) => normalizePhone10(c.mobile) === norm) ?? null;
      return NextResponse.json({ ok: true, profile: found }, { headers: { "Cache-Control": "no-store" } });
    }
    if (role === "authority" && empId) {
      const found = state.authorities[empId.trim().toUpperCase()] ?? null;
      return NextResponse.json({ ok: true, profile: found }, { headers: { "Cache-Control": "no-store" } });
    }

    return NextResponse.json(
      {
        ok: true,
        citizens: state.citizens,
        authorities: state.authorities,
        updatedAt: state.updatedAt,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err: unknown) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to load profiles." },
      { status: 500 },
    );
  }
}

async function handleProfileWrite(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      role?: "citizen" | "authority";
      action?: "upsert" | "reset_password" | "update_profile";
      previousMobile?: string;
      mobile?: string;
      name?: string;
      password?: string;
      address?: string;
      districtId?: string;
      districtName?: string;
      wardId?: string;
      wardName?: string;
      lat?: number;
      lng?: number;
      trustScore?: number;
      empId?: string;
      citizen?: CitizenAccount;
    };

    const nowIso = new Date().toISOString();

    if (body.role === "authority" || body.empId) {
      const empId = (body.empId ?? "").trim().toUpperCase();
      if (!empId) {
        return NextResponse.json(
          { ok: false, error: "Employee ID is required for authority profile updates." },
          { status: 400 },
        );
      }

      const normMobile = body.mobile ? normalizePhone10(body.mobile) : undefined;
      if (body.mobile && normMobile?.length !== 10) {
        return NextResponse.json(
          { ok: false, error: "Enter a valid 10-digit Indian mobile number." },
          { status: 400 },
        );
      }
      if (body.password && body.password.length < 6) {
        return NextResponse.json(
          { ok: false, error: "Password must be at least 6 characters." },
          { status: 400 },
        );
      }

      let savedAuth!: AuthorityProfileOverride;
      await mutateSharedBlob<SharedProfilesState>(PROFILES_BLOB_KEY, emptyProfiles, (curr) => {
        const existing = curr.authorities[empId];
        const dist = body.districtId
          ? KARNATAKA_DISTRICTS.find((d) => d.id === body.districtId)
          : undefined;
        const cleanName = body.name?.trim() || existing?.name;
        savedAuth = {
          ...(existing ?? { empId }),
          empId,
          ...(cleanName ? { name: cleanName, initials: computeInitials(cleanName) } : {}),
          ...(normMobile ? { mobile: normMobile } : {}),
          ...(body.districtId ? { districtId: body.districtId } : {}),
          ...(body.districtName || dist?.name
            ? { districtName: body.districtName ?? dist?.name }
            : {}),
          ...(body.wardId ? { wardId: body.wardId } : {}),
          ...(body.wardName ? { wardName: body.wardName } : {}),
          ...(dist ? { assignedWards: dist.wards.map((w) => w.name) } : {}),
          ...(body.password ? { password: body.password } : {}),
          updatedAt: nowIso,
        };
        return {
          ...curr,
          authorities: {
            ...curr.authorities,
            [empId]: savedAuth,
          },
          updatedAt: nowIso,
        };
      });

      return NextResponse.json({ ok: true, profile: savedAuth });
    }

    // Citizen register / reset_password / update_profile
    const rawTarget = body.citizen?.mobile ?? body.mobile ?? "";
    const normNew = normalizePhone10(rawTarget);
    const normPrev = normalizePhone10(body.previousMobile ?? rawTarget);

    if (normNew.length !== 10) {
      return NextResponse.json(
        { ok: false, error: "Enter a valid 10-digit Indian mobile number." },
        { status: 400 },
      );
    }
    if (body.password && body.password.length < 6) {
      return NextResponse.json(
        { ok: false, error: "Password must be at least 6 characters." },
        { status: 400 },
      );
    }

    let savedCitizen: (CitizenAccount & { updatedAt?: string }) | null = null;

    await mutateSharedBlob<SharedProfilesState>(PROFILES_BLOB_KEY, emptyProfiles, (curr) => {
      const idx = curr.citizens.findIndex(
        (c) =>
          normalizePhone10(c.mobile) === normPrev ||
          normalizePhone10(c.mobile) === normNew,
      );

      if (body.citizen) {
        const cleanName = body.citizen.name.trim();
        savedCitizen = {
          ...body.citizen,
          mobile: normNew,
          initials: computeInitials(cleanName),
          updatedAt: nowIso,
        };
      } else if (idx >= 0) {
        const existing = curr.citizens[idx];
        const cleanName = body.name?.trim() || existing.name;
        const dist = body.districtId
          ? KARNATAKA_DISTRICTS.find((d) => d.id === body.districtId)
          : undefined;
        const ward =
          dist?.wards.find((w) => w.id === body.wardId || w.name === body.wardName) ??
          dist?.wards[0];

        savedCitizen = {
          ...existing,
          mobile: normNew,
          name: cleanName,
          initials: computeInitials(cleanName),
          address: body.address?.trim() ?? existing.address,
          districtId: body.districtId ?? existing.districtId,
          districtName: body.districtName ?? dist?.name ?? existing.districtName,
          wardId: body.wardId ?? ward?.id ?? existing.wardId,
          wardName: body.wardName ?? ward?.name ?? existing.wardName,
          lat: body.lat ?? ward?.lat ?? existing.lat,
          lng: body.lng ?? ward?.lng ?? existing.lng,
          password: body.password ? body.password : existing.password,
          trustScore: body.trustScore ?? existing.trustScore,
          updatedAt: nowIso,
        };
      } else {
        const dist =
          KARNATAKA_DISTRICTS.find((d) => d.id === (body.districtId || "mysuru")) ??
          KARNATAKA_DISTRICTS[0];
        const ward =
          dist.wards.find((w) => w.id === body.wardId || w.name === body.wardName) ??
          dist.wards[0];
        const cleanName = body.name?.trim() || "Citizen";
        savedCitizen = {
          mobile: normNew,
          name: cleanName,
          password: body.password || "Demo@1234",
          address: body.address?.trim() || `${ward.name}, ${dist.name}`,
          districtId: dist.id,
          districtName: dist.name,
          wardId: ward.id,
          wardName: ward.name,
          lat: body.lat ?? ward.lat,
          lng: body.lng ?? ward.lng,
          initials: computeInitials(cleanName),
          registeredAt: nowIso,
          trustScore: body.trustScore ?? 0,
          updatedAt: nowIso,
        };
      }

      const nextCitizens =
        idx >= 0
          ? curr.citizens.map((c, i) => (i === idx ? savedCitizen! : c))
          : [...curr.citizens, savedCitizen!];

      return {
        ...curr,
        citizens: nextCitizens,
        updatedAt: nowIso,
      };
    });

    return NextResponse.json({ ok: true, profile: savedCitizen });
  } catch (err: unknown) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to save profile." },
      { status: 400 },
    );
  }
}

export async function POST(req: NextRequest) {
  return handleProfileWrite(req);
}

export async function PATCH(req: NextRequest) {
  return handleProfileWrite(req);
}
