const MIN_MOVING_SPEED = 5;
const MAX_FIX_AGE = 15 * 60_000;

export function satelliteSpeed(value) {
  const speed = Number.parseFloat(String(value ?? ""));
  return Number.isFinite(speed) && speed >= MIN_MOVING_SPEED ? Math.round(speed) : 0;
}

function fixTimestamp(value) {
  const input = String(value || "").trim();
  const match = /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})[T ](\d{1,2}):(\d{2})(.*)$/.exec(input);
  if (!match) return NaN;
  const [,year,month,day,hour,minute,tail] = match;
  const pad = value => value.padStart(2,"0");
  const text = `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${minute}${tail}`;
  return Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(text) ? text : text + "+08:00");
}

function givenName(value) {
  const name = String(value || "").trim().replace(/\s*(?:[（(].*?[）)])\s*/g, "").trim();
  if (!name || /^(?:[-—]+|公務車|未指定|未設定|無|N\/?A)$/i.test(name)) return "";
  const han = [...name];
  if (/^\p{Script=Han}+$/u.test(name) && han.length >= 2) {
    return han.slice(han.length >= 3 && /^(歐陽|司馬|上官|諸葛|司徒|尉遲|皇甫|令狐|慕容|夏侯)/.test(name) ? 2 : 1).join("");
  }
  return name.split(/\s+/)[0].slice(0, 24);
}

export function officeMovingDrivers(vehicles, now = Date.now()) {
  return vehicles.flatMap(vehicle => {
    if (!vehicle.is_own_fleet || !vehicle.has_position || /停車|靜止|熄火|離線|park|stop|offline/i.test(vehicle.status || "")) return [];
    const age = now - fixTimestamp(vehicle.gps_time);
    if (!satelliteSpeed(vehicle.speed) || !(age >= -60_000 && age <= MAX_FIX_AGE)) return [];
    return [{ name: givenName(vehicle.driver?.split(/[、/／]/)[0]) || "未指定司機" }];
  });
}
