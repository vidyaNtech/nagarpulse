// All 31 Karnataka districts with realistic wards and coordinates

export interface Ward {
  id: string;
  name: string;
  lat: number;
  lng: number;
}

export interface District {
  id: string;
  name: string;
  lat: number;   // district center
  lng: number;
  zoom: number;
  wards: Ward[];
}

export const KARNATAKA_DISTRICTS: District[] = [
  {
    id: "bengaluru_urban",
    name: "Bengaluru Urban",
    lat: 12.9716, lng: 77.5946, zoom: 12,
    wards: [
      { id: "bng_01", name: "Ward 1 • Kempegowda Nagar", lat: 12.9780, lng: 77.5700 },
      { id: "bng_02", name: "Ward 4 • Malleswaram", lat: 12.9980, lng: 77.5700 },
      { id: "bng_03", name: "Ward 11 • Jayanagar", lat: 12.9299, lng: 77.5832 },
      { id: "bng_04", name: "Ward 15 • Basavanagudi", lat: 12.9433, lng: 77.5750 },
      { id: "bng_05", name: "Ward 22 • Rajajinagar", lat: 12.9960, lng: 77.5500 },
      { id: "bng_06", name: "Ward 28 • Yeshwantpur", lat: 13.0210, lng: 77.5490 },
      { id: "bng_07", name: "Ward 35 • Whitefield", lat: 12.9698, lng: 77.7500 },
      { id: "bng_08", name: "Ward 42 • Electronic City", lat: 12.8410, lng: 77.6762 },
      { id: "bng_09", name: "Ward 50 • Yelahanka", lat: 13.1004, lng: 77.5963 },
      { id: "bng_10", name: "Ward 58 • Koramangala", lat: 12.9352, lng: 77.6245 },
    ],
  },
  {
    id: "mysuru",
    name: "Mysuru",
    lat: 12.2958, lng: 76.6394, zoom: 13,
    wards: [
      { id: "mys_01", name: "Ward 5 • Vijayanagar", lat: 12.3122, lng: 76.6080 },
      { id: "mys_02", name: "Ward 10 • Bogadi", lat: 12.2800, lng: 76.6180 },
      { id: "mys_03", name: "Ward 24 • Kuvempunagar", lat: 12.3098, lng: 76.6553 },
      { id: "mys_04", name: "Ward 31 • Nazarbad", lat: 12.3025, lng: 76.6500 },
      { id: "mys_05", name: "Ward 38 • Saraswathipuram", lat: 12.3200, lng: 76.6300 },
      { id: "mys_06", name: "Ward 44 • Gokulam", lat: 12.3350, lng: 76.6300 },
      { id: "mys_07", name: "Ward 52 • Lakshmipuram", lat: 12.3080, lng: 76.6650 },
      { id: "mys_08", name: "Ward 60 • Hebbal", lat: 12.2550, lng: 76.6700 },
    ],
  },
  {
    id: "dakshina_kannada",
    name: "Dakshina Kannada",
    lat: 12.8438, lng: 74.9900, zoom: 12,
    wards: [
      { id: "dk_01", name: "Ward 3 • Mangaluru City North", lat: 12.9141, lng: 74.8560 },
      { id: "dk_02", name: "Ward 7 • Attavar", lat: 12.8650, lng: 74.8800 },
      { id: "dk_03", name: "Ward 12 • Urwa", lat: 12.8800, lng: 74.8600 },
      { id: "dk_04", name: "Ward 18 • Kadri", lat: 12.8780, lng: 74.8456 },
      { id: "dk_05", name: "Ward 25 • Bejai", lat: 12.8520, lng: 74.8560 },
      { id: "dk_06", name: "Ward 32 • Falnir", lat: 12.8666, lng: 74.8484 },
    ],
  },
  {
    id: "dharwad",
    name: "Dharwad",
    lat: 15.4590, lng: 75.0078, zoom: 13,
    wards: [
      { id: "dwd_01", name: "Ward 2 • Sadashivanagar", lat: 15.4680, lng: 75.0100 },
      { id: "dwd_02", name: "Ward 8 • Keshwapur", lat: 15.4420, lng: 74.9950 },
      { id: "dwd_03", name: "Ward 14 • Hubli Old Town", lat: 15.3600, lng: 75.1240 },
      { id: "dwd_04", name: "Ward 20 • Deshpande Nagar", lat: 15.3680, lng: 75.1350 },
      { id: "dwd_05", name: "Ward 27 • Vidyanagar", lat: 15.3780, lng: 75.1180 },
    ],
  },
  {
    id: "belagavi",
    name: "Belagavi",
    lat: 15.8497, lng: 74.4977, zoom: 13,
    wards: [
      { id: "blg_01", name: "Ward 4 • Shahapur", lat: 15.8600, lng: 74.5000 },
      { id: "blg_02", name: "Ward 9 • Hindwadi", lat: 15.8420, lng: 74.4800 },
      { id: "blg_03", name: "Ward 16 • Camp Area", lat: 15.8550, lng: 74.5100 },
      { id: "blg_04", name: "Ward 23 • Tilakwadi", lat: 15.8280, lng: 74.5050 },
      { id: "blg_05", name: "Ward 30 • Gandhi Nagar", lat: 15.8650, lng: 74.4900 },
    ],
  },
  {
    id: "kalaburagi",
    name: "Kalaburagi",
    lat: 17.3297, lng: 76.8200, zoom: 13,
    wards: [
      { id: "klb_01", name: "Ward 3 • Ashok Nagar", lat: 17.3380, lng: 76.8260 },
      { id: "klb_02", name: "Ward 10 • Bheem Nagar", lat: 17.3200, lng: 76.8100 },
      { id: "klb_03", name: "Ward 17 • Super Market", lat: 17.3300, lng: 76.8200 },
      { id: "klb_04", name: "Ward 24 • Mominpura", lat: 17.3250, lng: 76.8300 },
    ],
  },
  {
    id: "shivamogga",
    name: "Shivamogga",
    lat: 13.9299, lng: 75.5681, zoom: 13,
    wards: [
      { id: "shv_01", name: "Ward 2 • Gandhi Nagar", lat: 13.9350, lng: 75.5700 },
      { id: "shv_02", name: "Ward 7 • Sagar Road", lat: 13.9200, lng: 75.5600 },
      { id: "shv_03", name: "Ward 15 • Vinobanagar", lat: 13.9400, lng: 75.5750 },
      { id: "shv_04", name: "Ward 22 • Nehru Nagar", lat: 13.9280, lng: 75.5650 },
    ],
  },
  {
    id: "tumakuru",
    name: "Tumakuru",
    lat: 13.3379, lng: 77.1000, zoom: 13,
    wards: [
      { id: "tmk_01", name: "Ward 5 • B H Road", lat: 13.3400, lng: 77.1050 },
      { id: "tmk_02", name: "Ward 12 • Kyatsandra", lat: 13.3300, lng: 77.0900 },
      { id: "tmk_03", name: "Ward 19 • Railway Layout", lat: 13.3450, lng: 77.1150 },
      { id: "tmk_04", name: "Ward 26 • Kasturba Nagar", lat: 13.3350, lng: 77.0980 },
    ],
  },
  {
    id: "udupi",
    name: "Udupi",
    lat: 13.3409, lng: 74.7421, zoom: 13,
    wards: [
      { id: "udp_01", name: "Ward 1 • Manipal", lat: 13.3550, lng: 74.7950 },
      { id: "udp_02", name: "Ward 6 • Ambalpady", lat: 13.3300, lng: 74.7500 },
      { id: "udp_03", name: "Ward 12 • Indrali", lat: 13.3200, lng: 74.7400 },
      { id: "udp_04", name: "Ward 20 • Kalsanka", lat: 13.3450, lng: 74.7350 },
    ],
  },
  {
    id: "ballari",
    name: "Ballari",
    lat: 15.1394, lng: 76.9214, zoom: 13,
    wards: [
      { id: "bll_01", name: "Ward 4 • Camp Area", lat: 15.1450, lng: 76.9280 },
      { id: "bll_02", name: "Ward 10 • Fort Area", lat: 15.1350, lng: 76.9150 },
      { id: "bll_03", name: "Ward 17 • Kudatini Road", lat: 15.1300, lng: 76.9300 },
      { id: "bll_04", name: "Ward 25 • Gandhinagar", lat: 15.1480, lng: 76.9100 },
    ],
  },
  {
    id: "vijayapura",
    name: "Vijayapura",
    lat: 16.8302, lng: 75.7100, zoom: 13,
    wards: [
      { id: "vjp_01", name: "Ward 3 • Bijapur Station", lat: 16.8350, lng: 75.7180 },
      { id: "vjp_02", name: "Ward 9 • Shahpur", lat: 16.8250, lng: 75.7050 },
      { id: "vjp_03", name: "Ward 15 • Aliyabad", lat: 16.8300, lng: 75.7250 },
    ],
  },
  {
    id: "davanagere",
    name: "Davanagere",
    lat: 14.4644, lng: 75.9218, zoom: 13,
    wards: [
      { id: "dvg_01", name: "Ward 2 • P J Extension", lat: 14.4700, lng: 75.9280 },
      { id: "dvg_02", name: "Ward 8 • Vinoba Nagar", lat: 14.4600, lng: 75.9150 },
      { id: "dvg_03", name: "Ward 15 • Harihar Road", lat: 14.4550, lng: 75.9350 },
      { id: "dvg_04", name: "Ward 22 • K R Layout", lat: 14.4680, lng: 75.9100 },
    ],
  },
  {
    id: "hassan",
    name: "Hassan",
    lat: 13.0068, lng: 76.1004, zoom: 13,
    wards: [
      { id: "hsn_01", name: "Ward 4 • B M Road", lat: 13.0100, lng: 76.1050 },
      { id: "hsn_02", name: "Ward 10 • Shankar Mutt", lat: 12.9980, lng: 76.0950 },
      { id: "hsn_03", name: "Ward 17 • R B Layout", lat: 13.0150, lng: 76.0980 },
    ],
  },
  {
    id: "mandya",
    name: "Mandya",
    lat: 12.5218, lng: 76.8951, zoom: 13,
    wards: [
      { id: "mnd_01", name: "Ward 3 • K R Extension", lat: 12.5250, lng: 76.8990 },
      { id: "mnd_02", name: "Ward 9 • Bus Stand Area", lat: 12.5180, lng: 76.8900 },
      { id: "mnd_03", name: "Ward 15 • M C Road", lat: 12.5280, lng: 76.9050 },
    ],
  },
  {
    id: "kodagu",
    name: "Kodagu",
    lat: 12.4244, lng: 75.7382, zoom: 13,
    wards: [
      { id: "kdg_01", name: "Ward 2 • Madikeri Town", lat: 12.4250, lng: 75.7390 },
      { id: "kdg_02", name: "Ward 5 • Kohinoor", lat: 12.4200, lng: 75.7350 },
      { id: "kdg_03", name: "Ward 10 • Virajpet", lat: 12.1990, lng: 75.7960 },
    ],
  },
  {
    id: "chikkamagaluru",
    name: "Chikkamagaluru",
    lat: 13.3161, lng: 75.7720, zoom: 13,
    wards: [
      { id: "cml_01", name: "Ward 2 • Coffee Board Layout", lat: 13.3200, lng: 75.7760 },
      { id: "cml_02", name: "Ward 8 • Nehru Nagar", lat: 13.3100, lng: 75.7680 },
      { id: "cml_03", name: "Ward 14 • Bus Stand Area", lat: 13.3180, lng: 75.7800 },
    ],
  },
  {
    id: "raichur",
    name: "Raichur",
    lat: 16.2120, lng: 77.3439, zoom: 13,
    wards: [
      { id: "rcr_01", name: "Ward 3 • Kalamma Gudda", lat: 16.2160, lng: 77.3490 },
      { id: "rcr_02", name: "Ward 9 • Jawahar Nagar", lat: 16.2080, lng: 77.3380 },
      { id: "rcr_03", name: "Ward 15 • Station Road", lat: 16.2200, lng: 77.3550 },
    ],
  },
  {
    id: "koppal",
    name: "Koppal",
    lat: 15.3486, lng: 76.1560, zoom: 13,
    wards: [
      { id: "kpl_01", name: "Ward 2 • Bus Stand", lat: 15.3520, lng: 76.1600 },
      { id: "kpl_02", name: "Ward 7 • Gandhi Nagar", lat: 15.3450, lng: 76.1500 },
    ],
  },
  {
    id: "gadag",
    name: "Gadag-Betageri",
    lat: 15.4166, lng: 75.6273, zoom: 13,
    wards: [
      { id: "gdg_01", name: "Ward 3 • Old Town", lat: 15.4200, lng: 75.6300 },
      { id: "gdg_02", name: "Ward 8 • Betageri", lat: 15.4120, lng: 75.6220 },
    ],
  },
  {
    id: "haveri",
    name: "Haveri",
    lat: 14.7939, lng: 75.4040, zoom: 13,
    wards: [
      { id: "hvr_01", name: "Ward 2 • Station Road", lat: 14.7980, lng: 75.4080 },
      { id: "hvr_02", name: "Ward 7 • Gandhi Nagar", lat: 14.7900, lng: 75.3990 },
    ],
  },
  {
    id: "uttara_kannada",
    name: "Uttara Kannada",
    lat: 14.7941, lng: 74.4977, zoom: 12,
    wards: [
      { id: "ukn_01", name: "Ward 2 • Karwar Town", lat: 14.8050, lng: 74.1310 },
      { id: "ukn_02", name: "Ward 6 • Sirsi Market", lat: 14.6200, lng: 74.8360 },
    ],
  },
  {
    id: "bagalkote",
    name: "Bagalkote",
    lat: 16.1800, lng: 75.6966, zoom: 13,
    wards: [
      { id: "bgl_01", name: "Ward 3 • Old Bagalkot", lat: 16.1850, lng: 75.7000 },
      { id: "bgl_02", name: "Ward 8 • New Layout", lat: 16.1750, lng: 75.6920 },
    ],
  },
  {
    id: "bidar",
    name: "Bidar",
    lat: 17.9120, lng: 77.5200, zoom: 13,
    wards: [
      { id: "bdr_01", name: "Ward 4 • Old Town", lat: 17.9160, lng: 77.5240 },
      { id: "bdr_02", name: "Ward 9 • Udgir Road", lat: 17.9080, lng: 77.5150 },
    ],
  },
  {
    id: "yadgir",
    name: "Yadgir",
    lat: 16.7700, lng: 77.1400, zoom: 13,
    wards: [
      { id: "ydg_01", name: "Ward 2 • Bus Stand", lat: 16.7740, lng: 77.1440 },
      { id: "ydg_02", name: "Ward 6 • Station Road", lat: 16.7660, lng: 77.1360 },
    ],
  },
  {
    id: "chamarajanagar",
    name: "Chamarajanagar",
    lat: 11.9200, lng: 76.9400, zoom: 13,
    wards: [
      { id: "cjn_01", name: "Ward 3 • K R Road", lat: 11.9240, lng: 76.9440 },
      { id: "cjn_02", name: "Ward 8 • Railway Layout", lat: 11.9160, lng: 76.9360 },
    ],
  },
  {
    id: "chikkaballapur",
    name: "Chikkaballapur",
    lat: 13.4355, lng: 77.7314, zoom: 13,
    wards: [
      { id: "cbp_01", name: "Ward 3 • Bus Stand Area", lat: 13.4390, lng: 77.7350 },
      { id: "cbp_02", name: "Ward 7 • G B Layout", lat: 13.4320, lng: 77.7280 },
    ],
  },
  {
    id: "kolar",
    name: "Kolar",
    lat: 13.1360, lng: 78.1294, zoom: 13,
    wards: [
      { id: "klr_01", name: "Ward 2 • Old Town", lat: 13.1400, lng: 78.1330 },
      { id: "klr_02", name: "Ward 6 • Mining Area", lat: 13.1300, lng: 78.1250 },
    ],
  },
  {
    id: "ramnagara",
    name: "Ramanagara",
    lat: 12.7157, lng: 77.2820, zoom: 13,
    wards: [
      { id: "rmn_01", name: "Ward 2 • Bus Stand", lat: 12.7190, lng: 77.2860 },
      { id: "rmn_02", name: "Ward 6 • Market Area", lat: 12.7120, lng: 77.2780 },
    ],
  },
  {
    id: "bengaluru_rural",
    name: "Bengaluru Rural",
    lat: 13.2112, lng: 77.5700, zoom: 12,
    wards: [
      { id: "bnr_01", name: "Ward 1 • Devanahalli Town", lat: 13.2460, lng: 77.7120 },
      { id: "bnr_02", name: "Ward 4 • Doddaballapur", lat: 13.2960, lng: 77.5380 },
      { id: "bnr_03", name: "Ward 7 • Hoskote", lat: 13.0710, lng: 77.7980 },
    ],
  },
  {
    id: "chitradurga",
    name: "Chitradurga",
    lat: 14.2300, lng: 76.3980, zoom: 13,
    wards: [
      { id: "ctd_01", name: "Ward 3 • Fort Area", lat: 14.2340, lng: 76.4020 },
      { id: "ctd_02", name: "Ward 8 • B D Road", lat: 14.2260, lng: 76.3940 },
    ],
  },
  {
    id: "tumkur_rural",
    name: "Tumakuru Rural",
    lat: 13.5000, lng: 77.2500, zoom: 12,
    wards: [
      { id: "tmkr_01", name: "Ward 2 • Tiptur Town", lat: 13.2650, lng: 76.4780 },
      { id: "tmkr_02", name: "Ward 5 • Sira", lat: 13.7430, lng: 76.9000 },
    ],
  },
];

/** Resolve district + ward from a lat/lng (simple nearest-centroid) */
export function resolveDistrictFromLatLng(lat: number, lng: number): { district: District; ward: Ward } {
  let bestDist = Infinity;
  let bestDistrict = KARNATAKA_DISTRICTS[0];
  let bestWard = KARNATAKA_DISTRICTS[0].wards[0];

  for (const district of KARNATAKA_DISTRICTS) {
    for (const ward of district.wards) {
      const d = Math.sqrt(Math.pow(lat - ward.lat, 2) + Math.pow(lng - ward.lng, 2));
      if (d < bestDist) {
        bestDist = d;
        bestDistrict = district;
        bestWard = ward;
      }
    }
  }
  return { district: bestDistrict, ward: bestWard };
}
