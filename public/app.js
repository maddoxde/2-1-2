const names = {
  ANA:"Anaheim Ducks", BOS:"Boston Bruins", BUF:"Buffalo Sabres", CAR:"Carolina Hurricanes",
  CBJ:"Columbus Blue Jackets", CGY:"Calgary Flames", CHI:"Chicago Blackhawks", COL:"Colorado Avalanche",
  DAL:"Dallas Stars", DET:"Detroit Red Wings", EDM:"Edmonton Oilers", FLA:"Florida Panthers",
  LAK:"Los Angeles Kings", MIN:"Minnesota Wild", MTL:"Montréal Canadiens", NJD:"New Jersey Devils",
  NSH:"Nashville Predators", NYI:"New York Islanders", NYR:"New York Rangers", OTT:"Ottawa Senators",
  PHI:"Philadelphia Flyers", PIT:"Pittsburgh Penguins", SEA:"Seattle Kraken", SJS:"San Jose Sharks",
  STL:"St. Louis Blues", TBL:"Tampa Bay Lightning", TOR:"Toronto Maple Leafs", UTA:"Utah Mammoth",
  VAN:"Vancouver Canucks", VGK:"Vegas Golden Knights", WPG:"Winnipeg Jets", WSH:"Washington Capitals"
};
const byId = id => document.getElementById(id);
const teamName = code => names[code] || code;
const shortNames = {
  ANA:"Anaheim", BOS:"Boston", BUF:"Buffalo", CAR:"Carolina", CBJ:"Columbus", CGY:"Calgary",
  CHI:"Chicago", COL:"Colorado", DAL:"Dallas", DET:"Detroit", EDM:"Edmonton", FLA:"Florida",
  LAK:"Los Angeles", MIN:"Minnesota", MTL:"Montréal", NJD:"New Jersey", NSH:"Nashville",
  NYI:"Islanders", NYR:"Rangers", OTT:"Ottawa", PHI:"Philadelphia", PIT:"Pittsburgh", SEA:"Seattle",
  SJS:"San Jose", STL:"St. Louis", TBL:"Tampa Bay", TOR:"Toronto", UTA:"Utah", VAN:"Vancouver",
  VGK:"Vegas", WPG:"Winnipeg", WSH:"Washington"
};
const teamColors = {
  ANA:"#ad400c", BOS:"#795100", BUF:"#133f8a", CAR:"#a5162b", CBJ:"#213d68", CGY:"#a82924",
  CHI:"#a31331", COL:"#7d294d", DAL:"#08735c", DET:"#a8152d", EDM:"#aa4709", FLA:"#9a243c",
  LAK:"#404855", MIN:"#226044", MTL:"#9b203c", NJD:"#aa2230", NSH:"#805600", NYI:"#15478d",
  NYR:"#1853a3", OTT:"#a22a37", PHI:"#ad3c1c", PIT:"#795600", SEA:"#1b606b", SJS:"#087383",
  STL:"#235293", TBL:"#164294", TOR:"#143b7e", UTA:"#286b83", VAN:"#136454", VGK:"#796027",
  WPG:"#304a75", WSH:"#a12c43",
};
const teamColor = code => teamColors[code] || "#324b62";
const fixed = digits => number => number.toFixed(digits);
const percent = number => Math.round(number * 100) + "%";
const starterPercent = new Intl.NumberFormat("en", {style:"percent", maximumFractionDigits:1});
const signed = n => (n > 0 ? "+" : "") + n.toFixed(2);
const eastern = (value, options) => new Intl.DateTimeFormat("en-US", {timeZone:"America/New_York", ...options}).format(new Date(value));
const day = iso => eastern(iso + "T12:00:00Z", {month:"short", day:"numeric", year:"numeric"});
function el(tag, value, className) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  if (className) node.className = className;
  return node;
}

let logos = {};
let openMatch;

function teamLabel(code, abbreviation = false) {
  const label = el("span", undefined, "team-label");
  label.style.setProperty("--team-color", teamColor(code));
  if (logos[code]) {
    const logo = el("img", undefined, "team-logo");
    logo.src = logos[code];
    logo.alt = "";
    logo.width = 22;
    logo.height = 22;
    logo.decoding = "async";
    label.append(logo);
  }
  label.append(el("span", abbreviation ? code : teamName(code), "team-name"));
  if (abbreviation) label.title = teamName(code);
  return label;
}

function gameCard(away, home, title) {
  const card = el("details", undefined, "match");
  card.name = "forecast-games";
  card.style.setProperty("--away-color", teamColor(away));
  card.style.setProperty("--home-color", teamColor(home));
  const heading = el("summary");
  card.setAttribute("aria-label", `${teamName(away)} at ${teamName(home)} · ${title}`);
  heading.append(el("p", title, "faceoff"));
  heading.addEventListener("click", () => {
    if (card.open) {
      if (openMatch === card) openMatch = null;
    } else {
      if (openMatch) openMatch.open = false;
      openMatch = card;
    }
  });
  card.append(heading);
  return {card, heading};
}

function gameSide(team, context, venue) {
  const group = el("div", undefined, "game-team");
  group.append(teamLabel(team));
  if (context?.record) group.append(el("span", `(${context.record.join("-")})`, "team-record"));
  if (venue) group.append(el("span", venue, "venue"));
  return group;
}

function gameDetails(sides, recordDate, projected, lineups) {
  const box = el("div", undefined, "game-details");
  box.append(el("p", `Records and standings entering ${day(recordDate)}`, "game-context-date"));
  for (const {team, info, starter, chances} of sides) {
    const section = el("div", undefined, "game-detail-team");
    section.dataset.team = team;
    section.style.setProperty("--team-color", teamColor(team));
    const rank = info?.rank ? `#${info.rank} in the ${info.conference === "E" ? "East" : "West"}` :
      info?.record?.some(Boolean) ? "Conference rank unavailable" : "Conference rank not set";
    section.append(teamLabel(team), el("p", rank, "conference-rank"));
    const report = lineups?.teams[team];
    if (projected) {
      if (report) {
        section.append(el("p", "Projected starting in goal", "starter-label"),
                       el("p", report.projected_goalie, "starter-name"));
        for (const [label, names] of [["Injured", report.injured], ["Scratched", report.scratched]]) {
          if (names.length) section.append(el("p", label + " · " + names.join(", "), "game-context-date"));
        }
        const source = el("a", "NHL lineup report");
        source.href = report.source;
        section.append(source);
      } else if (chances?.length) {
        section.append(el("p", "Goalie start estimate from recent rotation", "starter-label"));
        const list = el("ul", undefined, "starter-options");
        for (const goalie of chances) {
          const item = el("li");
          item.append(el("span", goalie.name), el("strong", starterPercent.format(goalie.start_share)));
          list.append(item);
        }
        section.append(list);
      } else {
        section.append(el("p", "Rotation estimate unavailable.", "game-context-date"));
      }
    } else {
      section.append(el("p", "Starting goalie", "starter-label"),
                     el("p", starter || "Starter unavailable", "starter-name"));
    }
    box.append(section);
  }
  if (projected && !lineups) {
    box.append(el("p", "Game-day lineup report pending.", "game-context-date"));
  }
  if (lineups) {
    const checked = eastern(lineups.checked_at, {month:"short",day:"numeric",hour:"numeric",minute:"2-digit"});
    box.append(el("p", "Lineups checked " + checked + " ET", "game-context-date"));
  }
  return box;
}

function standingsTrend(snapshot) {
  const trajectory = snapshot.points_trajectory;
  if (!trajectory) {
    byId("season-points-chart").hidden = true;
    return;
  }

  const timestamp = date => Date.parse(date + "T12:00:00Z");
  const shortDate = time => eastern(time, {month:"short", day:"numeric"});
  const through = timestamp(trajectory.through), origin = timestamp(trajectory.origin);
  const standings = snapshot.standings;
  const dates = new Set([origin, through]);
  const paths = {};
  for (const row of standings) {
    const path = trajectory.teams[row.team];
    const earned = [[origin, 0], ...path.earned.map(([day, points]) => [timestamp(day), points])];
    const projected = [[through, row.points], ...path.projected.map(([day, points]) => [timestamp(day), points])];
    for (const [time] of [...earned, ...projected]) dates.add(time);
    paths[row.team] = {earned, projected};
  }
  const timeline = [...dates].sort((a,b) => a - b);
  const end = timeline.at(-1), range = end - origin;
  const pointsAt = (team, time) => paths[team][time <= through ? "earned" : "projected"]
    .findLast(([date]) => date <= time)[1];

  const primary = byId("trend-team"), compare = byId("trend-compare"), scrub = byId("trend-scrub");
  const canvas = byId("trend-chart"), margin = {left:31, right:16, top:11, bottom:25};
  const ordered = standings.map(row => row.team).sort((a, b) => teamName(a).localeCompare(teamName(b)));
  const leaders = [...standings].sort((a, b) => b.projected_points - a.projected_points);
  compare.add(new Option("None", ""));
  for (const team of ordered) {
    primary.add(new Option(teamName(team), team));
    compare.add(new Option(teamName(team), team));
  }
  primary.value = leaders[0].team;
  compare.value = leaders[1].team;
  scrub.max = timeline.length - 1;
  scrub.value = timeline.indexOf(through);
  scrub.disabled = timeline.length < 2;
  byId("trend-future").hidden = end <= through;

  function selectedTeams() {
    const main = teamColor(primary.value), other = teamColor(compare.value);
    const colorGap = [1, 3, 5].reduce((d, i) =>
      d + Math.abs(parseInt(main.slice(i,i+2),16) - parseInt(other.slice(i,i+2),16)), 0);
    const teams = [{team:primary.value, color:main}];
    if (compare.value) teams.push({team:compare.value, color:colorGap < 100 ? "#257a82" : other});
    return teams;
  }

  function draw() {
    const plot = preparePlot(canvas);
    if (!plot) return;
    const {ctx, width, height} = plot;
    const teams = selectedTeams();
    const max = Math.max(...teams.map(({team}) => pointsAt(team, end)));
    const step = Math.max(5, Math.ceil(max / 30) * 5);
    const high = Math.max(step, Math.ceil(max / step) * step);
    const plotWidth = width - margin.left - margin.right, plotBottom = height - margin.bottom;
    const x = time => margin.left + (range ? (time - origin) / range : 0) * plotWidth;
    const y = points => plotBottom - points / high * (plotBottom - margin.top);
    if (end > through) {
      ctx.save();
      ctx.fillStyle = "#f0f0f0";
      ctx.fillRect(x(through), margin.top, x(end) - x(through), plotBottom - margin.top);
      ctx.restore();
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let tick = 0; tick <= high; tick += step) {
      gridLine(ctx, margin.left, y(tick), width - margin.right, y(tick));
      ctx.fillText(tick, margin.left - 7, y(tick));
    }
    if (range) {
      ctx.textBaseline = "alphabetic";
      const ticks = Math.min(width < 345 ? 3 : 5, Math.floor(range / 86400000) + 1);
      for (let i = 0; i < ticks; i++) {
        const time = origin + range * i / (ticks - 1);
        ctx.textAlign = i === 0 ? "left" : i === ticks - 1 ? "right" : "center";
        ctx.fillText(shortDate(time), x(time), height - 7);
      }
    }

    const active = timeline[Number(scrub.value)];
    gridLine(ctx, x(active), margin.top, x(active), plotBottom, "#888");
    function strokePath(values, color, dash) {
      const [[first, initial], ...rest] = values;
      ctx.setLineDash(dash);
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(x(first), y(initial));
      let previous = initial;
      for (const [time, points] of rest) {
        ctx.lineTo(x(time), y(previous));
        ctx.lineTo(x(time), y(points));
        previous = points;
      }
      ctx.stroke();
    }
    for (const [index, {team, color}] of teams.entries()) {
      const {earned, projected} = paths[team];
      ctx.lineWidth = index ? 2 : 2.8;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      strokePath([...earned, [through, earned.at(-1)[1]]], color, []);
      if (end > through) strokePath([...projected, [end, projected.at(-1)[1]]], color, [4,4]);
      ctx.setLineDash([]);
      ctx.fillStyle = color;
      for (const time of new Set([active, end])) {
        const px = x(time), py = y(pointsAt(team, time)), size = time === active ? 4.5 : 3;
        ctx.beginPath();
        if (index) ctx.rect(px-size, py-size, size*2, size*2);
        else ctx.arc(px, py, size, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }

  function render() {
    const time = timeline[Number(scrub.value)], future = time > through;
    const label = shortDate(time) + (future ? " · Projected" : " · Earned");
    byId("trend-date").textContent = label;
    scrub.setAttribute("aria-valuetext", label);
    byId("trend-values").replaceChildren(...selectedTeams().map(({team, color}, index) => {
      const value = el("div", undefined, "trend-value");
      value.style.setProperty("--series", color);
      value.dataset.marker = index ? "square" : "circle";
      value.append(teamLabel(team, true), el("strong", pointsAt(team, time).toFixed(future ? 1 : 0)));
      return value;
    }));
    for (const option of primary.options) option.disabled = option.value === compare.value;
    for (const option of compare.options) option.disabled = option.value === primary.value;
    draw();
  }

  function selectDate(event) {
    const {width, left} = canvas.getBoundingClientRect();
    const time = origin + range * (event.clientX - left - margin.left) / (width - margin.left - margin.right);
    const closest = timeline.reduce((best, date, i) => Math.abs(time - date) < Math.abs(time - timeline[best]) ? i : best, 0);
    if (closest !== Number(scrub.value)) {
      scrub.value = closest;
      render();
    }
  }

  for (const picker of [primary, compare]) picker.addEventListener("change", render);
  scrub.addEventListener("input", render);
  canvas.addEventListener("pointermove", event => { if (event.pointerType === "mouse") selectDate(event); });
  canvas.addEventListener("pointerdown", selectDate);
  new ResizeObserver(draw).observe(canvas);
  render();
}

function preparePlot(canvas) {
  const ctx = canvas.getContext("2d");
  const width = canvas.clientWidth, height = canvas.clientHeight;
  if (!ctx || !width || !height) return null;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  const style = getComputedStyle(canvas);
  ctx.font = `12px ${style.fontFamily}`;
  ctx.fillStyle = style.getPropertyValue("--muted").trim();
  return {ctx, width, height};
}

function gridLine(ctx, x1, y1, x2, y2, color = "#ddd") {
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function teamStrength(ratings, v2 = false) {
  const canvas = byId("strength-grid"), layer = byId("strength-teams"), tip = byId("strength-tooltip");
  const view = byId("strength-view"), hasRecent = ratings.every(row => row.recent_xg);
  if (v2) view.prepend(new Option("Opponent-adjusted five-on-five", "model"));
  view.value = v2 ? "model" : hasRecent ? "regulation" : "five_on_five";
  byId("strength-view-label").hidden = !hasRecent;
  const markers = [...ratings].sort((a, b) => teamName(a.team).localeCompare(teamName(b.team))).map(row => {
    const {team} = row;
    const button = el("button", undefined, "strength-marker");
    button.type = "button";
    button.dataset.team = team;
    button.style.setProperty("--team-color", teamColor(team));
    if (logos[team]) {
      const logo = el("img");
      logo.src = logos[team];
      logo.alt = "";
      button.append(logo);
    } else {
      button.append(team);
    }
    layer.append(button);
    return {...row, button, model_xg:{xgf:row.xgf,xga:row.xga}};
  });
  let active = null;
  let hovered = null;
  let focused = null;

  function show(marker) {
    if (active) active.button.removeAttribute("aria-describedby");
    active = marker;
    if (!marker) {
      tip.hidden = true;
      return;
    }
    tip.replaceChildren(teamLabel(marker.team), el("div",
      "xG for " + marker.xgf.toFixed(2) + " · xG against " + marker.xga.toFixed(2)));
    tip.hidden = false;
    marker.button.setAttribute("aria-describedby", tip.id);
    positionTip(marker);
  }

  function positionTip(marker) {
    const rect = marker.button.getBoundingClientRect(), plot = layer.getBoundingClientRect();
    const width = tip.offsetWidth, height = tip.offsetHeight;
    const center = rect.left + rect.width / 2 - plot.left;
    const left = Math.max(5, Math.min(plot.width - width - 5, center - width / 2));
    const above = rect.top - plot.top - height - 7;
    tip.style.left = left + "px";
    tip.style.top = (above < 5 ? rect.bottom - plot.top + 7 : above) + "px";
  }

  function draw() {
    const plot = preparePlot(canvas);
    if (!plot) return;
    const {ctx, width, height} = plot;
    const box = {left:35, top:16, right:width-18, bottom:height-28};
    const step = 0.2;
    const limits = key => {
      const values = markers.map(row => row[key]);
      return [Math.floor((Math.min(...values) - 0.04) / step) * step,
              Math.ceil((Math.max(...values) + 0.04) / step) * step];
    };
    const [minFor, maxFor] = limits("xgf"), [minAgainst, maxAgainst] = limits("xga");
    const x = value => box.left + (value - minFor) / (maxFor - minFor) * (box.right - box.left);
    const y = value => box.top + (value - minAgainst) / (maxAgainst - minAgainst) * (box.bottom - box.top);
    const mean = key => markers.reduce((sum, team) => sum + team[key], 0) / markers.length;
    const meanX = x(mean("xgf")), meanY = y(mean("xga"));
    ctx.save();
    ctx.fillStyle = "#f0f0f0";
    ctx.fillRect(meanX, box.top, box.right - meanX, meanY - box.top);
    ctx.restore();
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let tick = minFor; tick <= maxFor + 0.0001; tick += step) {
      gridLine(ctx, x(tick), box.top, x(tick), box.bottom);
      ctx.fillText(tick.toFixed(1), x(tick), box.bottom + 8);
    }
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (let tick = minAgainst; tick <= maxAgainst + 0.0001; tick += step) {
      gridLine(ctx, box.left, y(tick), box.right, y(tick));
      ctx.fillText(tick.toFixed(1), box.left - 7, y(tick));
    }
    ctx.setLineDash([3, 4]);
    gridLine(ctx, meanX, box.top, meanX, box.bottom, "#999");
    gridLine(ctx, box.left, meanY, box.right, meanY, "#999");
    ctx.setLineDash([]);

    const anchors = markers.map(marker => ({x:x(marker.xgf), y:y(marker.xga)}));
    const size = markers[0].button.offsetWidth;
    const positions = spreadLogos(anchors, box, size + 2);
    markers.forEach(({button, team}, i) => {
      const p = positions[i], origin = anchors[i];
      if (Math.hypot(p.x - origin.x, p.y - origin.y) > 4) {
        gridLine(ctx, origin.x, origin.y, p.x, p.y, "#999");
        ctx.fillStyle = teamColor(team);
        ctx.fillRect(origin.x-1, origin.y-1, 2, 2);
      }
      button.style.left = p.x + "px";
      button.style.top = p.y + "px";
    });
    if (active && !tip.hidden) positionTip(active);
  }

  function updateView() {
    for (const marker of markers) {
      const {xgf, xga} = marker.recent_xg?.[view.value] ?? marker.model_xg;
      marker.xgf = xgf;
      marker.xga = xga;
      marker.button.setAttribute("aria-label", teamName(marker.team) + ", xG for " + xgf.toFixed(2) +
        ", xG against " + xga.toFixed(2));
    }
    const description = view.value === "model" ? "Opponent-adjusted five-on-five xG for and against a league-average opponent." : view.value === "regulation"
      ? "Recent regulation play with both goalies on the ice, including power plays and shorthanded chances."
      : "Five-on-five play from recent games.";
    byId("strength-caption").textContent = description +
      " Hover or tap a logo for its values. Short lines connect offset logos to their exact positions.";
    draw();
    if (active) show(active);
  }

  for (const marker of markers) {
    marker.button.addEventListener("pointerenter", () => { hovered = marker; show(marker); });
    marker.button.addEventListener("pointerleave", () => { hovered = null; show(focused); });
    marker.button.addEventListener("focus", () => { focused = marker; show(marker); });
    marker.button.addEventListener("blur", () => { focused = null; show(hovered); });
    marker.button.addEventListener("click", () => show(marker));
    marker.button.addEventListener("keydown", event => {
      if (event.key === "Escape") show(null);
    });
  }
  view.addEventListener("change", updateView);
  new ResizeObserver(draw).observe(canvas);
  updateView();
}

function spreadLogos(anchors, bounds, distance) {
  const points = anchors.map(point => ({...point}));
  for (let pass = 0; pass < 50; pass++) {
    points.forEach((point, i) => {
      point.x += (anchors[i].x - point.x) * 0.06;
      point.y += (anchors[i].y - point.y) * 0.06;
    });
    for (let i = 0; i < points.length; i++) {
      const a = points[i];
      for (let j = i + 1; j < points.length; j++) {
        const b = points[j];
        const dx = b.x - a.x, dy = b.y - a.y;
        const gap = Math.hypot(dx, dy);
        if (gap >= distance) continue;
        const shift = (distance - gap) * 0.5;
        const pushX = gap ? shift * dx / gap : shift;
        const pushY = gap ? shift * dy / gap : 0;
        a.x -= pushX;
        a.y -= pushY;
        b.x += pushX;
        b.y += pushY;
      }
    }
    for (const point of points) {
      point.x = Math.max(bounds.left, Math.min(bounds.right, point.x));
      point.y = Math.max(bounds.top, Math.min(bounds.bottom, point.y));
    }
  }
  return points;
}

function matchups(games, context, goalies, cutoff) {
  const rotations = {};
  for (const goalie of [...goalies].sort((a, b) => b.start_share - a.start_share)) {
    (rotations[goalie.team] ??= []).push(goalie);
  }
  const picker = byId("game-day"), box = byId("matchups");
  const slate = [...games].sort((a,b) => Date.parse(a.start_utc) - Date.parse(b.start_utc));
  const dates = [...new Set(slate.map(g => g.date))].slice(0,7);
  if (!dates.length) {
    byId("day-label").hidden = true;
    box.append(el("p","No regular-season games in this forecast.","empty"));
    return;
  }
  for (const d of dates) picker.add(new Option(day(d), d));
  function render() {
    box.replaceChildren();
    for (const g of slate.filter(g => g.date === picker.value)) {
      const time = eastern(g.start_utc,{hour:"numeric",minute:"2-digit"});
      const {card, heading} = gameCard(g.away, g.home, time + " ET");
      const away = Math.round(100 * (g.away_ot + g.away_reg));
      for (const [team,prob,venue] of [[g.away,away,"Away"],[g.home,100-away,"Home"]]) {
        const row = el("div",undefined,"side");
        row.append(gameSide(team, context[team], venue), el("span",prob + "%", prob > 50 ? "prob favored-odds" : "prob"));
        heading.append(row);
      }
      const bar = el("div",undefined,"bar"), part = el("i");
      bar.setAttribute("aria-hidden","true");
      part.style.width = away + "%";
      bar.append(part);
      heading.append(bar);
      card.append(gameDetails([g.away, g.home].map(team => ({
        team, info: context[team], chances: rotations[team],
      })), cutoff, true, g.lineups));
      box.append(card);
    }
  }
  picker.addEventListener("change",render);
  render();
}

const divisions = {
  Atlantic: "BOS BUF DET FLA MTL OTT TBL TOR",
  Metropolitan: "CAR CBJ NJD NYI NYR PHI PIT WSH",
  Central: "CHI COL DAL MIN NSH STL UTA WPG",
  Pacific: "ANA CGY EDM LAK SEA SJS VAN VGK"
};
const conferences = {
  "Eastern Conference": ["Atlantic", "Metropolitan"],
  "Western Conference": ["Central", "Pacific"]
};
const columnHelp = {
  team: "The NHL team. For goalies, this is the club the rating row refers to.",
  name: "The goalie’s name.",
  games_played: "Regular-season games completed.",
  points: "Standings points earned so far. A win earns two points and an overtime or shootout loss earns one.",
  projected_points: "Average final points across all our season simulations.",
  mean_points: "Average final points under the alternative conditional recovery scenario.",
  playoff: "Fraction of simulated seasons in which the club qualifies for the playoffs.",
  elo: "Team strength rating updated after each game using results and five-on-five chances. Higher is stronger.",
  p10: "About one in ten simulations finish at or below this number.",
  p90: "About one in ten simulations finish at or above this number.",
  start_share: "The estimated share of the club’s starts for this goalie, based on recent usage.",
  gsax_per_100: "Goals saved above expected per 100 unblocked attempts. Positive means fewer goals allowed than the chances would suggest."
};

function table(id, rows, columns, initial) {
  const container = byId(id+"-table");
  const grid = el("table"), head = grid.createTHead().insertRow(), body = grid.createTBody();
  grid.setAttribute("aria-label",byId(id).querySelector("h2,summary").textContent);
  grid.id = id+"-rows";
  const scope = id === "standings" ? byId("standings-scope") : null;
  const more = el("button",undefined,"more");
  more.setAttribute("aria-controls",grid.id);
  let key = initial, asc = false, expanded = false;
  for (const [field,label,,ascending] of columns) {
    const th = el("th"), btn = el("button",label);
    th.scope = "col";
    if (field === "team") th.classList.add("team-column");
    btn.title = "Sort by " + label;
    btn.addEventListener("click",() => {
      asc = field === key ? !asc : Boolean(ascending);
      key = field;
      render();
    });
    const help = el("span",columnHelp[field],"column-help");
    help.id = id + "-help-" + field;
    btn.setAttribute("aria-describedby",help.id);
    th.append(btn,help);
    head.append(th);
  }
  function render() {
    columns.forEach(([field],i) => {
      const th = head.cells[i];
      if (field === key) th.setAttribute("aria-sort",asc ? "ascending" : "descending");
      else th.removeAttribute("aria-sort");
    });
    const selection = scope?.value;
    const allowed = names[selection] ? [selection] : selection ? (conferences[selection] || [selection])
      .flatMap(division => divisions[division].split(" ")) : null;
    const sorted = rows.filter(row => !allowed || allowed.includes(row.team)).sort((a,b) => {
      const left = key === "team" ? teamName(a.team) : a[key];
      const right = key === "team" ? teamName(b.team) : b[key];
      const diff = typeof left === "string" ? left.localeCompare(right) : left-right;
      return (asc ? diff : -diff) || a.team.localeCompare(b.team);
    });
    body.replaceChildren();
    for (const r of expanded ? sorted : sorted.slice(0,8)) {
      const tr = body.insertRow();
      for (const [field,,format] of columns) {
        const cell = tr.insertCell();
        if (field === "team") {
          cell.classList.add("team-column");
          cell.append(teamLabel(r.team));
        }
        else cell.textContent = format ? format(r[field]) : r[field];
      }
    }
    more.hidden = sorted.length <= 8;
    more.textContent = expanded ? "Show fewer rows" : "Show all " + sorted.length + (id === "goalies" ? " goalie entries" : " teams");
    more.setAttribute("aria-expanded",String(expanded));
  }
  more.addEventListener("click",()=>{expanded = !expanded; render();});
  scope?.addEventListener("change",()=>{expanded = false; render();});
  container.append(grid);
  container.after(more);
  render();
}

async function json(url) {
  const response = await fetch(url,{cache:"no-cache"});
  if (!response.ok) throw new Error("Forecast request failed");
  return response.json();
}
async function pastGames(context) {
  const box = byId("results-games"), picker = byId("results-day");
  try {
    const games = await json("./data/game-history.json");
    const dates = [...new Set(games.map(game => game.date))];
    if (!dates.length) {
      box.textContent = "No final scores yet.";
      return;
    }
    byId("results-label").hidden = false;
    for (const date of dates) picker.add(new Option(day(date), date));
    function render() {
      box.replaceChildren();
      for (const game of games.filter(game => game.date === picker.value)) {
        const status = {OT: "Final / OT", SO: "Final / SO"}[game.period] || "Final";
        const {card, heading} = gameCard(game.away, game.home, status);
        const gameContext = context[game.id] ?? {};
        const home = game.p_home == null ? null : Math.round(100 * game.p_home);
        const sides = [["away", game.away_score, home == null ? null : 100 - home],
                       ["home", game.home_score, home]];
        for (const [side, score, odds] of sides) {
          const row = el("div", undefined, "side");
          const values = el("div", undefined, "game-values");
          values.append(el("strong", score));
          if (odds != null) {
            const pregame = el("span", undefined, "venue");
            pregame.append(el("span", odds + "%", odds > 50 ? "favored-odds" : undefined), " pregame");
            values.append(pregame);
          }
          row.append(gameSide(game[side], gameContext[side]), values);
          heading.append(row);
        }
        const details = gameDetails(sides.map(([side]) => ({
          team: game[side], info: gameContext[side], starter: gameContext.starters?.[side],
        })), game.date, false);
        if (home != null) {
          const source = game.odds_source === "replay" ? "Historical replay" : "Saved forecast";
          const favorite = game.p_home > 0.5 ? game.home : game.away;
          const oddsNote = game.p_home === 0.5 ? "Even odds" :
            (shortNames[favorite] ?? teamName(favorite)) + " favored";
          details.append(el("p", source + " · " + oddsNote, "game-context-date"));
        }
        card.append(details);
        box.append(card);
      }
    }
    picker.addEventListener("change", render);
    render();
  } catch {
    box.textContent = "Past games are temporarily unavailable.";
  }
}

function standingsPicker() {
  const select = byId("standings-scope");
  const host = select.parentElement;
  const group = el("optgroup");
  group.label = "Teams";
  for (const code of Object.keys(names).sort((a, b) => teamName(a).localeCompare(teamName(b)))) {
    group.append(new Option(teamName(code), code));
  }
  select.append(group);

  const picker = el("details", undefined, "scope-picker");
  const summary = el("summary");
  summary.setAttribute("aria-label", "Show teams");
  const menu = el("div", undefined, "scope-menu");
  const options = [...select.options].map(option => {
    const button = el("button");
    button.type = "button";
    if (names[option.value]) button.append(teamLabel(option.value));
    else button.textContent = option.textContent;
    button.addEventListener("click", () => {
      select.value = option.value;
      select.dispatchEvent(new Event("change"));
      picker.open = false;
      summary.focus();
    });
    menu.append(button);
    return [option, button];
  });
  function showSelection() {
    const option = select.selectedOptions[0];
    summary.setAttribute("aria-label", "Show teams: " + option.textContent);
    summary.replaceChildren(names[option.value] ? teamLabel(option.value) : option.textContent);
    for (const [candidate, button] of options) button.setAttribute("aria-pressed", candidate === option);
  }
  select.addEventListener("change", showSelection);
  picker.addEventListener("keydown", event => {
    if (event.key === "Escape" && picker.open) {
      picker.open = false;
      summary.focus();
    }
  });
  document.addEventListener("pointerdown", event => {
    if (!picker.contains(event.target)) picker.open = false;
  });
  showSelection();
  picker.append(summary, menu);
  host.after(picker);
  host.hidden = true;
}

async function start() {
  const [pointer, images, gameContext] = await Promise.all([
    json("./data/latest.json"),
    json("./shot-map/logos.json").catch(() => ({})),
    json("./data/game-context.json").catch(() => ({})),
  ]);
  logos = images;
  if (pointer.schema_version !== 1 || !/^forecast-[0-9a-f]{16}\.json$/.test(pointer.forecast)) throw new Error("Unknown snapshot");
  const s = await json("./data/" + pointer.forecast);
  if (![1, 2].includes(s.schema_version)) throw new Error("Unknown forecast version");
  byId("season").textContent = s.season + "–" + String(s.season+1).slice(-2) + " regular season";
  byId("lead-summary").textContent = "Game odds and projected finishes for all 32 teams, based on " +
    s.simulations.toLocaleString("en-US") + " simulations of the season from " + day(s.as_of) + ".";
  const stamp = byId("updated");
  stamp.dateTime = s.updated_at;
  stamp.textContent = eastern(s.updated_at,{month:"short",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"});
  byId("method").textContent = "We look at how teams and goalies have played recently, then play out the rest of the season thousands of times. Each run starts with the points teams have already earned and allows for hot and cold stretches." +
    (s.latest_result ? " This run includes results through " + day(s.latest_result) + "." : "");
  if (s.model) {
    byId("method").textContent = "Independent model V2 combines opponent-adjusted team strength, individual goalie ratings and projected skater ability. " +
      s.recovery_scenarios.primary + ". " + s.recovery_scenarios.uncertainty +
      (s.model.pending_game_ids.length ? " Shot data are pending for " + s.model.pending_game_ids.length + " completed games; their points are banked." : "") +
      " Ratings use eligible observations through " + day(s.model.last_team_goalie_observation) + ".";
    const note = document.createElement("p");
    note.textContent = s.recovery_scenarios.primary + ". Alternative: " + s.recovery_scenarios.alternative + ".";
    byId("standings-table").before(note);
  }
  standingsTrend(s);
  teamStrength(s.teams, Boolean(s.model));
  const current = gameContext.as_of === s.as_of ? gameContext.current : {};
  matchups(s.games, current, s.goalies, s.as_of);
  pastGames(gameContext.historical ?? {});
  standingsPicker();
  const team = ["team","Team",teamName,true];
  const standingsColumns = [team,["games_played","Played"]];
  if (s.schema_version === 2) standingsColumns.push(["elo","Elo",fixed(0)]);
  standingsColumns.push(["points","Points"],["projected_points","Projected",fixed(1)],
    ["p10","10th pct.",fixed(0)],["p90","90th pct.",fixed(0)]);
  if (s.model) standingsColumns.push(["playoff","Playoffs",percent]);
  table("standings",s.standings,standingsColumns,"projected_points");
  if (s.model) {
    const details = el("details");
    details.id = "alternative-standings";
    details.append(el("summary", "Alternative conditional recovery scenario"));
    const box = el("div", undefined, "table-box");
    box.id = "alternative-standings-table";
    details.append(el("p", s.recovery_scenarios.alternative), box);
    byId("standings-table").after(details);
    table("alternative-standings",s.recovery_scenarios.alternative_standings,
      [team,["mean_points","Projected",fixed(1)],["p10","10th pct.",fixed(0)],["p90","90th pct.",fixed(0)],["playoff","Playoffs",percent]],"mean_points");
  }
  table("goalies",s.goalies,[["name","Goalie",null,true],["team","Club",null,true],["start_share","Start share",percent],["gsax_per_100","GSAx / 100",signed]],"gsax_per_100");
  byId("report").hidden = false;
  byId("status").hidden = true;
}
start().catch(() => {
  byId("status").textContent = "The forecast could not be loaded. Refresh the page to try again.";
});
