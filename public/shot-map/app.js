const byId = id => document.getElementById(id);
const svgNS = "http://www.w3.org/2000/svg";
const colors = ["transparent", "#729de0", "#ffe9a7", "#ffc36e", "#fa8852", "#e75246", "#a42b48"];
const scoringThresholds = [.05, .10, .20, .35];
const sumValues = values => Object.values(values ?? {}).reduce((sum, value) => sum + value, 0);
const percent = new Intl.NumberFormat("en", {style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1});
const integer = new Intl.NumberFormat("en");
const chance = logOdds => 1 / (1 + Math.exp(-logOdds));
const seasonLabel = year => `${year}–${String(year + 1).slice(-2)}`;

function svg(tag, attributes) {
  const element = document.createElementNS(svgNS, tag);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
  return element;
}

function polygonPoints(x, y, radius) {
  return Array.from({length: 6}, (_, index) => {
    const angle = index * Math.PI / 3;
    return [x + radius * Math.cos(angle), y + radius * Math.sin(angle)].join(",");
  }).join(" ");
}

function coordinates([x, y]) {
  const depth = 89 - x;
  const distance = Math.hypot(depth, y);
  const angle = Math.abs(Math.atan2(y, depth)) * 180 / Math.PI;
  return `${Math.round(distance)} ft from goal · ${Math.round(angle)}° angle`;
}

function nearest(cells, x, y) {
  let best = 0;
  let distance = Infinity;
  cells.forEach(([cx, cy], index) => {
    const candidate = Math.hypot(cx - x, cy - y);
    if (candidate < distance) {
      best = index;
      distance = candidate;
    }
  });
  return best;
}

function renderLegend() {
  const legend = byId("legend");
  legend.replaceChildren();
  const labels = ["No shots", "0%", "<5%", "5–10%", "10–20%", "20–35%", "35%+"];
  colors.forEach((color, index) => {
    const bin = document.createElement("span");
    const swatch = document.createElement("i");
    swatch.style.backgroundColor = color;
    bin.append(swatch, labels[index]);
    legend.append(bin);
  });
}

function playerLabel(element, player, clubs, role = "") {
  const key = String(player.id ?? player.name);
  if (element.dataset.player === key) return;
  element.dataset.player = key;
  element.replaceChildren();
  const club = clubs[player.club];
  if (club?.logo) {
    const logo = document.createElement("img");
    logo.className = "team-logo";
    logo.src = club.logo;
    logo.alt = "";
    logo.decoding = "async";
    if (element.getAttribute("role") === "option") logo.loading = "lazy";
    logo.addEventListener("error", () => logo.remove(), {once: true});
    element.append(logo);
  }
  const text = document.createElement("span");
  text.className = "player-label-text";
  text.append(role ? `${role}: ${player.name}` : player.name);
  if (player.club) {
    const team = document.createElement("span");
    team.className = "player-club";
    team.textContent = club?.name ?? player.club;
    text.append(team);
  }
  element.append(text);
}

function playerSearch(id, players, clubs, initial, onSelect) {
  const input = byId(id);
  const list = byId(id + "-options");
  const average = {name: id === "goalie" ? "League-average goalie" : "League-average shooter"};
  const choices = [average, ...players];
  const searchText = value => value.normalize("NFD").replace(/\p{Diacritic}/gu, "").replaceAll("·", " ").toLowerCase();
  let selected = choices.find(player => player.name === initial) ?? average;
  let matches = [];
  let active = -1;
  const selectedText = () => selected.club ? `${selected.name} · ${selected.club}` : selected.name;
  input.value = selectedText();

  function close() {
    list.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
    input.value = selectedText();
  }

  function choose(player) {
    selected = player;
    close();
    onSelect(player);
  }

  function show(query) {
    const words = searchText(query.trim()).split(/\s+/);
    matches = choices.filter(player => words.every(word =>
      searchText(`${player.name} ${player.club ?? ""} ${clubs[player.club]?.name ?? ""}`).includes(word)));
    list.replaceChildren();
    list.scrollTop = 0;
    for (const [index, player] of matches.entries()) {
      const option = document.createElement("div");
      option.id = `${id}-option-${index}`;
      option.setAttribute("role", "option");
      option.setAttribute("aria-selected", "false");
      playerLabel(option, player, clubs);
      option.addEventListener("mousedown", event => event.preventDefault());
      option.addEventListener("click", () => choose(player));
      list.append(option);
    }
    if (!matches.length) {
      const message = document.createElement("p");
      message.setAttribute("role", "status");
      message.textContent = "No matching players";
      list.append(message);
    }
    active = -1;
    input.removeAttribute("aria-activedescendant");
    list.hidden = false;
    input.setAttribute("aria-expanded", "true");
  }

  input.addEventListener("focus", () => {
    input.select();
    show("");
  });
  input.addEventListener("click", () => {
    if (list.hidden) {
      input.select();
      show("");
    }
  });
  input.addEventListener("input", () => show(input.value));
  input.addEventListener("blur", close);
  input.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      close();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (list.hidden) show("");
      if (!matches.length) return;
      active = Math.max(0, Math.min(matches.length - 1, active + (event.key === "ArrowDown" ? 1 : -1)));
      for (const [index, option] of [...list.children].entries()) {
        option.setAttribute("aria-selected", String(index === active));
      }
      input.setAttribute("aria-activedescendant", list.children[active].id);
      list.children[active].scrollIntoView({block: "nearest"});
    } else if (event.key === "Enter" && !list.hidden) {
      event.preventDefault();
      if (matches.length) choose(matches[Math.max(active, 0)]);
    }
  });
  return () => selected;
}

function setup(model) {
  const kind = byId("kind");
  const seasons = [byId("season"), byId("second-season")];
  const seasonStatus = byId("season-status");
  const compare = byId("compare");
  const cells = model.cells.flatMap(([x, y], index) => x < 89 ? [{x, y, index}] : []);
  const positions = cells.map(({x, y}) => [x, y]);
  let selected = nearest(positions, 71, 0);
  function setSeasons(select, player) {
    select.replaceChildren(new Option("All available seasons", ""));
    for (const year of [...(player.seasons ?? model.seasons)].reverse()) {
      select.add(new Option(seasonLabel(year), year));
    }
  }
  const shooter = playerSearch("shooter", model.shooters.filter(player => player.active), model.clubs, "Auston Matthews", player => {
    setSeasons(seasons[0], player);
    update();
  });
  const otherShooter = playerSearch("second-shooter", model.shooters.filter(player => player.active), model.clubs, "Connor McDavid", player => {
    setSeasons(seasons[1], player);
    update();
  });
  const goalie = playerSearch("goalie", model.goalies.filter(player => player.active), model.clubs, "Igor Shesterkin", update);
  setSeasons(seasons[0], shooter());
  setSeasons(seasons[1], otherShooter());
  const shotTypes = Object.keys(model.types);
  kind.add(new Option("All shot types", ""));
  for (const [code, label] of Object.entries(model.types)) kind.add(new Option(label, code));
  kind.value = "WRIST";
  let seasonRows;
  const attemptShards = new Map();
  const detailPanels = [byId("first-attempts"), byId("second-attempts")];

  function showAttempts(panel, player, index, type, year, count) {
    if (!player.id || !count) {
      panel.open = false;
      panel.hidden = true;
      return;
    }
    panel.hidden = false;
    panel.querySelector("summary").textContent =
      `${player.name} · ${integer.format(count)} ${count === 1 ? "attempt" : "attempts"}`;
    const body = panel.querySelector(".attempt-list");
    const key = `${player.id}/${index}/${type}/${year}`;
    const load = async () => {
      const shard = player.id % model.attemptShards;
      body.textContent = "Loading attempts…";
      body.dataset.key = key;
      try {
        if (!attemptShards.has(shard)) {
          attemptShards.set(shard, fetch(`./attempts/${shard}.json?v=${model.version}`).then(response => {
            if (!response.ok) throw new Error("Attempt list request failed");
            return response.json();
          }).catch(error => {
            attemptShards.delete(shard);
            throw error;
          }));
        }
        const data = await attemptShards.get(shard);
        if (body.dataset.key !== key) return;
        const attempts = data.attempts[player.id].filter(row =>
          row[0] === index && (!type || row[1] === type) && (!year || Math.floor(row[5] / 1000000) === year));
        if (attempts.length !== count) throw new Error("Attempt count mismatch");
        const table = document.createElement("table");
        table.createCaption().textContent = `${player.name} · recorded attempts from the selected hex`;
        const header = table.createTHead().insertRow();
        for (const label of ["Date", "Matchup", "Goalie", "Outcome", "Hand", "Shot type"]) {
          const th = document.createElement("th");
          th.scope = "col";
          th.textContent = label;
          header.append(th);
        }
        const rows = table.createTBody();
        for (const [, shotType, goalieId, hand, outcome, gameId] of attempts.reverse()) {
          const row = rows.insertRow();
          const [date, away, home] = data.games[gameId];
          for (const value of [
            date,
            `${away} at ${home}`,
            data.goalies[goalieId] || "Unknown",
            ["Goal", "Saved", "Missed"][outcome],
            hand === "L" ? "Left" : "Right",
            model.types[shotType],
          ]) row.insertCell().textContent = value;
        }
        body.replaceChildren(table);
      } catch {
        if (body.dataset.key === key) {
          body.textContent = "Attempts are temporarily unavailable. Close and reopen to retry.";
          delete body.dataset.key;
        }
      }
    };
    panel.ontoggle = () => {
      if (panel.open && body.dataset.key !== key) load();
    };
    if (panel.open && body.dataset.key !== key) load();
  }

  const hexes = cells.map(({x, y, index: modelIndex}, index) => {
    const cx = 42.5 + y;
    const cy = 100 - x;
    const points = polygonPoints(cx, cy, model.radius);
    const group = svg("g", {class: "hex", role: "button", tabindex: "-1"});
    const fill = svg("polygon", {class: "fill", points});
    const r = model.radius;
    const h = r * Math.sqrt(3) / 2;
    const halves = [-1, 1].map(side => svg("polygon", {class: "fill", points: [
      [cx, cy - h], [cx + side * r / 2, cy - h], [cx + side * r, cy],
      [cx + side * r / 2, cy + h], [cx, cy + h],
    ].map(point => point.join(",")).join(" ")}));
    const title = svg("title", {});
    group.append(title, fill, ...halves);
    group.addEventListener("click", () => select(index, false));
    group.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        select(index, true);
        return;
      }
      const arrow = {
        ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [1, 0], ArrowDown: [-1, 0],
      }[event.key];
      if (!arrow) return;
      event.preventDefault();
      const next = nearest(positions, x + arrow[0] * 8, y + arrow[1] * 8);
      select(next, true);
    });
    byId("hexes").append(group);
    return {group, fill, halves, title, points, cx, cy, modelIndex, location: coordinates([x, y])};
  });

  function select(index, focus) {
    selected = index;
    update();
    if (focus) hexes[index].group.focus();
  }

  function update() {
    const years = seasons.map(select => Number(select.value));
    if (years.some(Boolean) && !seasonRows) return;
    const players = [shooter(), otherShooter()];
    const keeper = goalie();
    const comparing = compare.checked;
    const type = kind.value;
    const includedTypes = type ? [type] : shotTypes;
    const selectedIndex = hexes[selected].modelIndex;
    const countAt = (series, index) => includedTypes.reduce(
      (sum, key) => sum + (series?.[key]?.[index] ?? 0), 0);

    const profiles = players.map((player, i) => {
      const league = years[i] ? seasonRows[years[i]] : model;
      const stats = player.id ? (years[i] ? league.shooters[player.id] : player) : league;
      const counts = model.cells.map((_, index) => countAt(stats?.counts, index));
      return {player, stats, counts};
    });

    function predict(player, index) {
      const recent = model.matchup;
      const hasLocalMix = countAt(recent.counts, index) > 0;
      const effect = (player.finishing ?? 0) + (keeper.effect ?? 0);
      let weighted = 0;
      let weight = 0;
      for (const key of includedTypes) {
        const rate = Math.min(.999, Math.max(.001, recent.rates[key][index]));
        const adjusted = chance(Math.log(rate / (1 - rate)) + effect);
        const mix = hasLocalMix ? recent.counts[key][index] : sumValues(recent.counts[key]);
        weighted += mix * adjusted;
        weight += mix;
      }
      return weighted / weight;
    }

    for (const id of ["second-setup", "second-season-field", "second-result"]) {
      byId(id).hidden = !comparing;
    }
    byId("probabilities").classList.toggle("comparing", comparing);
    byId("location").textContent = `${hexes[selected].location} · ${model.types[type] ?? "All shot types"}`;

    playerLabel(byId("matchup-goalie"), keeper, model.clubs, "Goalie");

    for (const [i, profile] of profiles.entries()) {
      const prefix = i === 0 ? "first" : "second";
      const count = profile.counts[selectedIndex];
      const goals = countAt(profile.stats?.goals, selectedIndex);
      const time = years[i] ? seasonLabel(years[i]) : "All available seasons";
      playerLabel(byId(prefix + "-name"), profile.player, model.clubs, "Shooter");
      const leagueMatchup = !profile.player.id && !keeper.id;
      byId(i === 0 ? "probability" : "second-probability").textContent = leagueMatchup
        ? count ? percent.format(goals / count) : ""
        : percent.format(predict(profile.player, selectedIndex));
      byId(prefix + "-estimate-label").textContent = leagueMatchup
        ? "Observed league scoring rate"
        : "Estimated goal percentage";
      const scorer = profile.player.id ? profile.player.name : "League shooters";
      const tally = count
        ? `${scorer} scored ${integer.format(goals)} ${goals === 1 ? "goal" : "goals"} on ${integer.format(count)} ${count === 1 ? "attempt" : "attempts"}`
        : `No recorded attempts for ${profile.player.id ? scorer : "league shooters"} from this hex`;
      byId(prefix + "-sample").textContent = `${tally} · ${time}`;
      showAttempts(detailPanels[i], profile.player, selectedIndex, type, years[i], i === 0 || comparing ? count : 0);
    }
    byId("attempt-details").hidden = detailPanels.every(panel => panel.hidden);
    byId("goalie-readout").hidden = !keeper.id;
    if (keeper.id) {
      const attempts = countAt(keeper.counts, selectedIndex);
      const lastName = keeper.name.split(" ").pop();
      const shotLabel = type ? `${model.types[type].toLowerCase()} ` : "";
      const allTypes = type ? "" : " across all shot types";
      byId("sample").textContent =
        `${lastName} has faced ${integer.format(attempts)} ${shotLabel}${attempts === 1 ? "attempt" : "attempts"} from this hex${allTypes}.`;
      byId("goalie-period").textContent = `Sample covers ${seasonLabel(model.firstSeason)} through ${through}.`;
    }

    function observed(profile, index) {
      const attempts = profile.counts[index];
      const goals = countAt(profile.stats?.goals, index);
      const value = attempts ? goals / attempts : null;
      const level = value === null ? 0 : value === 0 ? 1 :
        2 + scoringThresholds.filter(cutoff => value >= cutoff).length;
      const text = attempts ? `${percent.format(value)} observed · ${goals}/${attempts}` : "No attempts";
      return {color: colors[level], text};
    }
    hexes.forEach(({group, fill, halves, title, location, modelIndex}, index) => {
      const first = observed(profiles[0], modelIndex);
      let result = `${players[0].name} · ${first.text}`;
      fill.setAttribute("fill", first.color);
      fill.setAttribute("visibility", comparing ? "hidden" : "visible");
      for (const half of halves) half.setAttribute("visibility", comparing ? "visible" : "hidden");
      if (comparing) {
        const second = observed(profiles[1], modelIndex);
        halves[0].setAttribute("fill", first.color);
        halves[1].setAttribute("fill", second.color);
        result += ` · ${players[1].name} · ${second.text}`;
      }
      const text = `${location} · ${result}`;
      group.setAttribute("tabindex", index === selected ? "0" : "-1");
      group.setAttribute("aria-pressed", index === selected);
      group.setAttribute("aria-label", text);
      title.textContent = text;
    });
    const {points, cx, cy} = hexes[selected];
    byId("selected-halo").setAttribute("points", points);
    byId("selected-outline").setAttribute("points", points);
    byId("selected-dot").setAttribute("cx", cx);
    byId("selected-dot").setAttribute("cy", cy);
  }

  byId("controls").addEventListener("change", update);
  byId("controls").addEventListener("submit", event => event.preventDefault());
  for (const select of seasons) select.addEventListener("change", async () => {
    seasonStatus.hidden = true;
    if (!select.value || seasonRows) return;
    for (const field of seasons) field.disabled = true;
    seasonStatus.textContent = "Loading the selected season…";
    seasonStatus.hidden = false;
    try {
      const response = await fetch(`./seasons.json?v=${model.version}`);
      if (!response.ok) throw new Error("Season data unavailable");
      seasonRows = await response.json();
      seasonStatus.hidden = true;
    } catch {
      for (const field of seasons) field.value = "";
      seasonStatus.textContent = "Season data is unavailable. Showing all seasons.";
    } finally {
      for (const field of seasons) field.disabled = false;
      update();
    }
  });
  const through = new Intl.DateTimeFormat("en", {dateStyle: "medium", timeZone: "UTC"}).format(new Date(model.through));
  byId("data-summary").textContent = `The sample contains ${integer.format(model.attempts)} unblocked regulation five-on-five attempts from ${seasonLabel(model.firstSeason)} through ${through}.`;
  renderLegend();
  update();
  byId("status").hidden = true;
  byId("lab").hidden = false;
}

async function start() {
  const [model, logos] = await Promise.all([
    fetch("./model.json?v=7").then(response => {
      if (!response.ok) throw new Error("Shot model request failed");
      return response.json();
    }),
    fetch("./logos.json").then(response => response.ok ? response.json() : {}).catch(() => ({})),
  ]);
  if (model.version !== 7) throw new Error("Unknown shot model version");
  for (const [code, logo] of Object.entries(logos)) {
    if (model.clubs[code]) model.clubs[code].logo = logo;
  }
  setup(model);
}

start().catch(() => {
  byId("status").textContent = "Shot estimates are temporarily unavailable. Refresh the page to try again.";
});
