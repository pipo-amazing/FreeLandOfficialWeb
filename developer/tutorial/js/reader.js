const output = document.querySelector('#markdown-document');
document.querySelector('[data-current-year]').textContent = new Date().getFullYear();
function inline(parent, text) {
  const pattern = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\))/g;
  let cursor = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > cursor) parent.append(document.createTextNode(text.slice(cursor, match.index)));
    const token = match[0]; let node;
    if (token.startsWith('`')) { node = document.createElement('code'); node.textContent = token.slice(1,-1); }
    else if (token.startsWith('**')) { node = document.createElement('strong'); node.textContent = token.slice(2,-2); }
    else if (token.startsWith('*')) { node = document.createElement('em'); node.textContent = token.slice(1,-1); }
    else {
      const link = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/); const url = link[2].trim();
      const safe = /^(https?:\/\/|mailto:|\/|\.\.?\/|#)/i.test(url);
      if (safe) { node = document.createElement('a'); node.href = url; node.textContent = link[1]; if (/^https?:/i.test(url)) { node.target='_blank'; node.rel='noopener noreferrer'; } }
      else { node = document.createTextNode(link[1]); }
    }
    parent.append(node); cursor = match.index + token.length;
  }
  if (cursor < text.length) parent.append(document.createTextNode(text.slice(cursor)));
}
function cells(line) { return line.trim().replace(/^\|/,'').replace(/\|$/,'').split('|').map((cell)=>cell.trim()); }
function renderMarkdown(markdown) {
  output.replaceChildren(); const lines = markdown.replaceAll('\r\n','\n').split('\n'); let i=0;
  while (i<lines.length) {
    const line=lines[i]; if (!line.trim()) { i++; continue; }
    if (line.trim().startsWith('```')) { const lang=line.trim().slice(3).trim(); i++; const code=[]; while(i<lines.length&&!lines[i].trim().startsWith('```')) code.push(lines[i++]); i++; const pre=document.createElement('pre'); const block=document.createElement('code'); if(lang) block.dataset.language=lang; block.textContent=code.join('\n'); pre.append(block); output.append(pre); continue; }
    const heading=line.match(/^(#{1,6})\s+(.+)$/); if(heading){const h=document.createElement(`h${heading[1].length}`);inline(h,heading[2].replace(/\s+#+\s*$/,''));output.append(h);i++;continue;}
    if(/^\s*([-*_])\1\1+\s*$/.test(line)){output.append(document.createElement('hr'));i++;continue;}
    if(line.includes('|')&&i+1<lines.length&&/^\s*\|?\s*:?-{3,}/.test(lines[i+1])){const heads=cells(line),table=document.createElement('table'),thead=document.createElement('thead'),tr=document.createElement('tr');heads.forEach((cell)=>{const th=document.createElement('th');inline(th,cell);tr.append(th);});thead.append(tr);table.append(thead);i+=2;const tbody=document.createElement('tbody');while(i<lines.length&&lines[i].includes('|')){const row=document.createElement('tr');cells(lines[i++]).forEach((cell)=>{const td=document.createElement('td');inline(td,cell);row.append(td);});tbody.append(row);}table.append(tbody);output.append(table);continue;}
    const listMatch=line.match(/^\s*([-+*]|\d+\.)\s+(.+)$/);if(listMatch){const ordered=/\d+\./.test(listMatch[1]),list=document.createElement(ordered?'ol':'ul');while(i<lines.length){const item=lines[i].match(/^\s*([-+*]|\d+\.)\s+(.+)$/);if(!item||(/\d+\./.test(item[1]))!==ordered)break;const li=document.createElement('li');inline(li,item[2]);list.append(li);i++;}output.append(list);continue;}
    if(/^>\s?/.test(line)){const quote=document.createElement('blockquote');while(i<lines.length&&/^>\s?/.test(lines[i])){const p=document.createElement('p');inline(p,lines[i++].replace(/^>\s?/,''));quote.append(p);}output.append(quote);continue;}
    const paragraph=[line.trim()];i++;while(i<lines.length&&lines[i].trim()&&!/^(#{1,6}\s|```|>\s?|\s*([-+*]|\d+\.)\s+)/.test(lines[i])) paragraph.push(lines[i++].trim());const p=document.createElement('p');inline(p,paragraph.join(' '));output.append(p);
  }
}
fetch('EXTENSION_API.md',{cache:'no-store'}).then(async (response)=>{if(!response.ok)throw new Error(response.status===404?'EXTENSION_API.md is not here yet. Add the file to developer/tutorial/.':`Could not load guide (HTTP ${response.status}).`);const text=await response.text();renderMarkdown(text);document.querySelector('#reader-status').textContent='Guide loaded';}).catch((error)=>{document.querySelector('#reader-status').textContent='Guide not added yet';const message=document.createElement('div');message.className='reader-empty';const title=document.createElement('h2');title.textContent='EXTENSION_API.md is ready to be added';const detail=document.createElement('p');detail.textContent=error.message;message.append(title,detail);output.replaceChildren(message);});
