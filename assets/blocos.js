function serializedBlockString(encoded, property) {
  // Moodle encodes string lengths in bytes, including multibyte text.
  try {
    const bytes = atob(encoded);
    const prefix = 's:' + property.length + ':"' + property + '";s:';
    const pos = bytes.indexOf(prefix);
    if (pos < 0) return "";
    const start = pos + prefix.length;
    const match = /^(\d+):"/.exec(bytes.slice(start));
    if (!match) return "";
    const body = start + match[0].length;
    const raw = bytes.slice(body, body + Number(match[1]));
    return new TextDecoder().decode(Uint8Array.from(raw, c => c.charCodeAt(0)));
  } catch { return ""; }
}

async function courseBlocks(archive) {
  const paths = archive.names().filter(n => /^course\/blocks\/[^/]+\/block\.xml$/.test(n));
  const blocks = await Promise.all(paths.map(async path => {
    const root = (await archive.xml(path))?.documentElement;
    if (!root || direct(root.querySelector("block_positions > block_position"), "visible") === "0") return;
    const kind = direct(root, "blockname");
    const weight = Number(direct(root,"defaultweight"));
    if (kind === "html") {
      const encoded = direct(root,"configdata");
      const html = serializedBlockString(encoded,"text");
      if (html) return {kind, weight, title:serializedBlockString(encoded,"title") || "Informações do curso", html, context:root.getAttribute("contextid")};
    }
    if (kind === "xp") {
      const xml = await archive.xml(path.replace(/block\.xml$/, "xp.xml"));
      const config = xml?.querySelector("config");
      if (!config || direct(config,"enabled") === "0") return;
      const rules = [];
      for (const filter of xml.querySelectorAll("filters > filter")) {
        try {
          const event = JSON.parse(direct(filter,"ruledata")).value;
          if (typeof event === "string") rules.push({event,points:Number(direct(filter,"points"))});
        } catch { /* Other rule types have no single event value. */ }
      }
      return {kind,weight,title:direct(config,"blocktitle") || "Level Up XP", instructions:plain(direct(config,"instructions")),rules};
    }
  }));
  return blocks.filter(Boolean).sort((a,b) => a.weight-b.weight);
}

async function displayCourseBlocks(current) {
  const area = $("courseBlocks");
  area.replaceChildren();
  area.hidden = !current?.blocks?.length;
  for (const block of current?.blocks || []) {
    if (course !== current) return;
    const card = element("section",null,"course-block");
    area.append(card);
    card.append(element("h2",block.kind === "xp" ? "Level Up XP · " + block.title : block.title));
    if (block.kind === "html") {
      await rich(card,block.html,"1",current.records.get(block.context) || [],"content");
      continue;
    }
    card.append(element("p",block.instructions));
    const names = {record_created:"Publicação no mural",comment_created:"Comentário"};
    const list = element("ul");
    for (const rule of block.rules) {
      const name = rule.event.split("\\").at(-1);
      list.append(element("li",(names[name] || name) + " · " + rule.points + " XP"));
    }
    card.append(list);
    const score = element("output","Participação simulada nesta prévia: 0 XP");
    card.append(score);
    block.score = 0;
    block.output = score;
  }
}
function previewParticipation(eventName) {
  const block = course?.blocks?.find(item=>item.kind === "xp" && item.output);
  const rule = block?.rules.find(item=>item.event.endsWith("\\" + eventName));
  if (rule) {
    block.score += rule.points;
    block.output.textContent = "Participação simulada nesta prévia: " + block.score + " XP";
  }
}
