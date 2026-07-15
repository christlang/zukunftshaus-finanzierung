function parseGermanNumber(str){
    let s = str.replace(/[^\d.,-]/g,'').trim();
    if(s.includes('.') && s.includes(',')) s = s.replace(/\./g,'').replace(',', '.');
    else if(s.includes(',')) s = s.replace(',', '.');
    else s = s.replace(/\.(?=\d{3}(\D|$))/g, '');
    return parseFloat(s);
}

function parseMarkdown(text){
    const lines = text.split('\n');
    const entries = [];
    let currentGroup = '';
    for(const line of lines){
        const m = line.match(/^(\s*)[*-]\s+(.*)$/);
        if(!m) continue;
        const indent = m[1].length;
        const content = m[2].trim();
        if(!content) continue;
        const kv = content.match(/^([a-zA-Z_][a-zA-Z0-9_]*)(?:\(([^)]*)\))?(?:\[([^\]]*)\])?\s*(:|=)\s*(.+)$/);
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
            currentGroup = content.replace(/—.*/, '').trim();
        }
    }
    return entries;
}

function buildFormulas(entries){
    const formulas = {};
    entries.forEach(e => { formulas[e.key] = e.op === ':' ? String(parseGermanNumber(e.raw)) : e.raw; });
    return formulas;
}

function getDeps(expr, knownKeys){
    const tokens = expr.match(/[a-zA-Z_][a-zA-Z0-9_]*/g) || [];
    return [...new Set(tokens)].filter(t => knownKeys.includes(t));
}

function topoSort(formulas){
    const keys = Object.keys(formulas);
    const deps = {}, unknown = {};
    keys.forEach(k=>{
        deps[k] = getDeps(formulas[k], keys);
        const allTokens = formulas[k].match(/[a-zA-Z_][a-zA-Z0-9_]*/g) || [];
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

function fmt(n){
    if(!isFinite(n)) return '—';
    return n.toLocaleString('de-DE', { maximumFractionDigits: 2 });
}

function splitFormat(format){
    if(!format) return { prefix: '', suffix: '' };
    const idx = format.indexOf('$x');
    if(idx === -1) return { prefix: '', suffix: format };
    return { prefix: format.slice(0, idx), suffix: format.slice(idx + 2) };
}

function autoResize(textarea){
    textarea.style.height = 'auto';
    textarea.style.height = textarea.scrollHeight + 'px';
}

function readableFormula(expr, keyToLabel){
    return expr.replace(/[a-zA-Z_][a-zA-Z0-9_]*/g, tok => {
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

    let html = '';
    Object.entries(groups).forEach(([g, items])=>{
        html += `<div class="group-head">${g}</div>`;
        items.forEach(e=>{
            const hasErr = errors[e.key] || (unknown[e.key] && unknown[e.key].length);
            const formulaToggle = e.op === '=' ? `<span class="formula-toggle" data-key="${e.key}" title="Formel anzeigen">?</span>` : '';
            const { prefix, suffix } = splitFormat(e.format);
            const numText = hasErr ? 'Fehler' : prefix + fmt(scope[e.key]);
            const unitText = hasErr ? '' : suffix;
            html += `<div class="row" data-key="${e.key}">
    <span><span class="dot ${hasErr ? 'err' : 'ok'}"></span><span class="key">${e.label || e.key}</span>${formulaToggle}</span>
    <span class="val ${hasErr ? 'err' : ''}"><span class="val-num">${numText}</span><span class="val-unit">${unitText}</span></span>
  </div>`;
        });
    });
    document.getElementById('out').innerHTML = html || '<div class="row">Keine Einträge erkannt.</div>';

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
    module.exports = { parseGermanNumber, parseMarkdown, buildFormulas, getDeps, topoSort, getTransitiveDeps, evaluate, fmt, splitFormat, readableFormula, render };
}
