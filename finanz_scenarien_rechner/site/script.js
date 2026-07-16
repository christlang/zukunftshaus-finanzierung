function parseGermanNumber(str){
    let s = str.replace(/[^\d.,-]/g,'').trim();
    if(s.includes('.') && s.includes(',')) s = s.replace(/\./g,'').replace(',', '.');
    else if(s.includes(',')) s = s.replace(',', '.');
    else s = s.replace(/\.(?=\d{3}(\D|$))/g, '');
    return parseFloat(s);
}

function parseHeading(content){
    let headerContent = content;
    let summaryKey = null;
    const sumMatch = headerContent.match(/\s*=\s*([\p{L}_][\p{L}\p{N}_]*)\s*$/u);
    if(sumMatch){
        summaryKey = sumMatch[1];
        headerContent = headerContent.slice(0, sumMatch.index);
    }
    const name = headerContent.replace(/—.*/, '').trim();
    return { name, summaryKey };
}

function parseMarkdown(text){
    const lines = text.split('\n');
    const entries = [];
    const groupSummaries = {};
    const sectionSummaries = {};
    const groupSections = {};
    let currentGroup = '';
    let currentSection = '';
    for(const line of lines){
        const heading = line.match(/^#\s+(.*)$/);
        if(heading){
            const { name, summaryKey } = parseHeading(heading[1].trim());
            currentSection = name;
            sectionSummaries[currentSection] = summaryKey;
            continue;
        }
        const m = line.match(/^(\s*)[*-]\s+(.*)$/);
        if(!m) continue;
        const indent = m[1].length;
        const content = m[2].trim();
        if(!content) continue;
        const kv = content.match(/^([\p{L}_][\p{L}\p{N}_]*)(?:\(([^)]*)\))?(?:\[([^\]]*)\])?\s*(:|=)\s*(.+)$/u);
        if(kv){
            const [, key, label, format, op, rest] = kv;
            let rawVal = rest.trim(), desc = '';
            const sepIdx = rawVal.lastIndexOf(' - ');
            if(sepIdx !== -1){
                desc = rawVal.slice(sepIdx + 3).trim();
                rawVal = rawVal.slice(0, sepIdx).trim();
            }
            entries.push({ key, label: (label||'').trim(), format: (format||'').trim(), op, raw: rawVal, desc, group: currentGroup, indent });
        } else if(indent === 0){
            const { name, summaryKey } = parseHeading(content);
            currentGroup = name;
            groupSummaries[currentGroup] = summaryKey;
            groupSections[currentGroup] = currentSection;
        }
    }
    entries.groupSummaries = groupSummaries;
    entries.sectionSummaries = sectionSummaries;
    entries.groupSections = groupSections;
    return entries;
}

function buildFormulas(entries){
    const formulas = {};
    entries.forEach(e => {
        formulas[e.key] = e.op === ':' ? String(parseGermanNumber(e.raw)) : e.raw.replace(/(\d),(?=\d)/g, '$1.');
    });
    return formulas;
}

function getDeps(expr, knownKeys){
    const tokens = expr.match(/[\p{L}_][\p{L}\p{N}_]*/gu) || [];
    return [...new Set(tokens)].filter(t => knownKeys.includes(t));
}

function topoSort(formulas){
    const keys = Object.keys(formulas);
    const deps = {}, unknown = {};
    keys.forEach(k=>{
        deps[k] = getDeps(formulas[k], keys);
        const allTokens = formulas[k].match(/[\p{L}_][\p{L}\p{N}_]*/gu) || [];
        const unk = allTokens.filter(t => !keys.includes(t));
        if(unk.length) unknown[k] = unk;
    });
    const sorted = [], visited = new Set(), visiting = new Set(), cycles = [];
    function visit(k, path){
        if(visited.has(k)) return;
        if(visiting.has(k)){ cycles.push([...path, k].join(' → ')); return; }
        visiting.add(k);
        deps[k].forEach(d => visit(d, [...path, k]));
        visiting.delete(k); visited.add(k);
        sorted.push(k);
    }
    keys.forEach(k => visit(k, []));
    return { sorted, deps, unknown, cycles };
}

function getTransitiveDeps(key, deps){
    const seen = new Set();
    const stack = [...(deps[key] || [])];
    while(stack.length){
        const k = stack.pop();
        if(seen.has(k)) continue;
        seen.add(k);
        (deps[k] || []).forEach(d => stack.push(d));
    }
    return seen;
}

function evaluate(formulas, order){
    const scope = {}, errors = {};
    order.forEach(k=>{
        try{
            const fn = new Function(...Object.keys(scope), 'return (' + formulas[k] + ');');
            scope[k] = fn(...Object.values(scope));
        } catch(e){
            errors[k] = e.message;
            scope[k] = NaN;
        }
    });
    return { scope, errors };
}

function fmt(n, decimals = 2){
    if(!isFinite(n)) return '—';
    return n.toLocaleString('de-DE', { maximumFractionDigits: decimals });
}

function splitFormat(format){
    if(!format) return { prefix: '', suffix: '', decimals: null };
    const m = format.match(/\$x(?:\.(\d+))?/);
    if(!m) return { prefix: '', suffix: format, decimals: null };
    return {
        prefix: format.slice(0, m.index),
        suffix: format.slice(m.index + m[0].length),
        decimals: m[1] === undefined ? null : Number(m[1]),
    };
}

function autoResize(textarea){
    textarea.style.height = 'auto';
    textarea.style.height = textarea.scrollHeight + 'px';
}

function readableFormula(expr, keyToLabel){
    return expr.replace(/[\p{L}_][\p{L}\p{N}_]*/gu, tok => {
        if(Object.prototype.hasOwnProperty.call(keyToLabel, tok)){
            return `<span class="formula-ref" data-key="${tok}">${keyToLabel[tok]}</span>`;
        }
        return tok;
    });
}

function scrollToRow(key){
    const row = document.querySelector(`.row[data-key="${key}"]`);
    if(!row) return;
    row.scrollIntoView({ behavior: 'smooth', block: 'center' });
    row.classList.add('flash');
    setTimeout(() => row.classList.remove('flash'), 1000);
}

function toggleFormula(key, formulas, deps, keyToLabel){
    const out = document.getElementById('out');
    const alreadyOpen = out.querySelector(`.formula-box[data-for="${key}"]`);
    out.querySelectorAll('.formula-box').forEach(b => b.remove());
    out.querySelectorAll('.row.highlight-direct, .row.highlight-indirect, .row.highlight-target').forEach(r =>
        r.classList.remove('highlight-direct', 'highlight-indirect', 'highlight-target'));
    if(alreadyOpen) return;

    const direct = new Set(deps[key] || []);
    getTransitiveDeps(key, deps).forEach(k => {
        const row = out.querySelector(`.row[data-key="${k}"]`);
        if(row) row.classList.add(direct.has(k) ? 'highlight-direct' : 'highlight-indirect');
    });

    const targetRow = out.querySelector(`.row[data-key="${key}"]`);
    if(targetRow){
        targetRow.classList.add('highlight-target');
        targetRow.insertAdjacentHTML('afterend',
            `<div class="formula-box" data-for="${key}">Formel: ${readableFormula(formulas[key], keyToLabel)}</div>`);
        targetRow.nextElementSibling.querySelectorAll('.formula-ref').forEach(ref => {
            ref.addEventListener('click', () => scrollToRow(ref.dataset.key));
        });
    }
}

function valueHtml(scope, errors, unknown, key, format){
    const hasErr = errors[key] || (unknown[key] && unknown[key].length);
    const { prefix, suffix, decimals } = splitFormat(format);
    const numText = hasErr ? 'Fehler' : prefix + fmt(scope[key], decimals ?? 2);
    const unitText = hasErr ? '' : suffix;
    return `<span class="val ${hasErr ? 'err' : ''}"><span class="val-num">${numText}</span><span class="val-unit">${unitText}</span></span>`;
}

const collapsedGroups = new Set();

function toggleCollapse(head){
    const key = head.dataset.key;
    const collapsed = !collapsedGroups.has(key);
    if(collapsed) collapsedGroups.add(key); else collapsedGroups.delete(key);
    head.classList.toggle('collapsed', collapsed);
    head.querySelector('.chevron').textContent = collapsed ? '▸' : '▾';
    head.nextElementSibling.style.display = collapsed ? 'none' : '';
}

function headHtml(className, key, label, collapsed, summaryHtml){
    return `<div class="${className}${collapsed ? ' collapsed' : ''}" data-key="${key}">
    <span class="${className}-label"><span class="chevron">${collapsed ? '▸' : '▾'}</span>${label}</span>${summaryHtml}
  </div>`;
}

function render(){
    const textarea = document.getElementById('md-in');
    autoResize(textarea);
    const text = textarea.value;
    const entries = parseMarkdown(text);
    const formulas = buildFormulas(entries);
    const { sorted, deps, unknown, cycles } = topoSort(formulas);
    const { scope, errors } = evaluate(formulas, sorted);

    const keyToLabel = {};
    entries.forEach(e => { keyToLabel[e.key] = e.label || e.key; });

    const groups = {};
    entries.forEach(e => { (groups[e.group || '—'] ||= []).push(e); });
    const groupSummaries = entries.groupSummaries || {};
    const groupSections = entries.groupSections || {};
    const sectionSummaries = entries.sectionSummaries || {};

    const sectionOrder = [];
    const sectionGroups = {};
    Object.keys(groups).forEach(g => {
        const sec = groupSections[g] || '';
        if(!(sec in sectionGroups)){ sectionGroups[sec] = []; sectionOrder.push(sec); }
        sectionGroups[sec].push(g);
    });

    function summaryHtmlFor(summaryKey){
        if(!summaryKey) return '';
        const summaryEntry = entries.find(e => e.key === summaryKey);
        return valueHtml(scope, errors, unknown, summaryKey, summaryEntry ? summaryEntry.format : '');
    }

    function groupHtml(g){
        const collapsed = collapsedGroups.has('group:' + g);
        let out = headHtml('group-head', 'group:' + g, g, collapsed, summaryHtmlFor(groupSummaries[g]));
        out += `<div class="group-body"${collapsed ? ' style="display:none"' : ''}>`;
        groups[g].forEach(e=>{
            const hasErr = errors[e.key] || (unknown[e.key] && unknown[e.key].length);
            const formulaToggle = e.op === '=' ? `<span class="formula-toggle" data-key="${e.key}" title="Formel anzeigen">?</span>` : '';
            out += `<div class="row" data-key="${e.key}">
    <span><span class="dot ${hasErr ? 'err' : 'ok'}"></span><span class="key">${e.label || e.key}</span>${formulaToggle}</span>
    ${valueHtml(scope, errors, unknown, e.key, e.format)}
  </div>`;
        });
        out += `</div>`;
        return out;
    }

    let html = '';
    sectionOrder.forEach(sec => {
        if(sec){
            const collapsed = collapsedGroups.has('section:' + sec);
            html += headHtml('section-head', 'section:' + sec, sec, collapsed, summaryHtmlFor(sectionSummaries[sec]));
            html += `<div class="section-body"${collapsed ? ' style="display:none"' : ''}>`;
        }
        sectionGroups[sec].forEach(g => { html += groupHtml(g); });
        if(sec) html += `</div>`;
    });
    document.getElementById('out').innerHTML = html || '<div class="row">Keine Einträge erkannt.</div>';

    document.getElementById('out').querySelectorAll('.group-head, .section-head').forEach(head => {
        head.addEventListener('click', () => toggleCollapse(head));
    });

    document.getElementById('out').querySelectorAll('.formula-toggle').forEach(btn => {
        btn.addEventListener('click', () => toggleFormula(btn.dataset.key, formulas, deps, keyToLabel));
    });

    const errList = [];
    Object.entries(unknown).forEach(([k, u]) => errList.push(`${k}: unbekannte Referenz ${u.join(', ')}`));
    cycles.forEach(c => errList.push('Zyklus: ' + c));
    document.getElementById('errors').innerHTML = errList.map(e => '<div>' + e + '</div>').join('');

    document.getElementById('order').textContent = 'reihenfolge: ' + sorted.join(' → ');
}

if(typeof document !== 'undefined'){
    document.getElementById('md-in').addEventListener('input', render);

    fetch('daten.md')
        .then(res => res.text())
        .then(text => {
            document.getElementById('md-in').value = text;
            render();
        });
}

if(typeof module !== 'undefined' && module.exports){
    module.exports = { parseGermanNumber, parseMarkdown, buildFormulas, getDeps, topoSort, getTransitiveDeps, evaluate, fmt, splitFormat, readableFormula, valueHtml, render };
}
