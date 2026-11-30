import { useMemo, useState } from 'react';

/**
 * Depo dosyalarını açılır-kapanır klasör ağacı olarak gösterir.
 * - Klasörler önce, sonra dosyalar; ikisi de alfabetik.
 * - Arama yazılınca yalnızca eşleşen dosyalar ve onları içeren klasörler gösterilir, klasörler açık gelir.
 * - Bekleyen değişiklikler harfle işaretlenir: Y (yeni), D (düzenlendi), A (yeniden adlandırıldı).
 * - Satırın üzerine gelince işlemler: dosyada yeniden adlandır / sil, klasörde yeni dosya.
 */

const STATUS = {
  new: { letter: 'Y', title: 'Yeni dosya', tone: 'text-emerald-700' },
  modified: { letter: 'D', title: 'Düzenlendi', tone: 'text-amber-700' },
  renamed: { letter: 'A', title: 'Yeniden adlandırıldı', tone: 'text-sky-700' },
};

function ActionButton({ icon, title, onClick }) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      className="p-0.5 rounded text-on-surface-variant hover:text-on-background hover:bg-surface-container-highest"
    >
      <span className="material-symbols-outlined text-[15px] leading-none">{icon}</span>
    </button>
  );
}

const ICON_BY_EXTENSION = {
  cs: 'code', js: 'javascript', jsx: 'javascript', ts: 'code', tsx: 'code', json: 'data_object', css: 'css',
  html: 'html', md: 'article', yml: 'settings', yaml: 'settings', ps1: 'terminal', sql: 'database', xml: 'code',
  csproj: 'settings', slnx: 'settings', config: 'settings', png: 'image', jpg: 'image', jpeg: 'image', webp: 'image',
  svg: 'image', ico: 'image', txt: 'description', env: 'key', gitignore: 'visibility_off',
};

function iconFor(name) {
  const extension = name.includes('.') ? name.split('.').pop().toLowerCase() : '';
  return ICON_BY_EXTENSION[extension] ?? 'description';
}

function buildTree(files) {
  const root = { name: '', path: '', folders: new Map(), files: [] };
  for (const file of files) {
    const parts = file.path.split('/');
    let node = root;
    for (let i = 0; i < parts.length - 1; i += 1) {
      const name = parts[i];
      if (!node.folders.has(name)) {
        node.folders.set(name, { name, path: parts.slice(0, i + 1).join('/'), folders: new Map(), files: [] });
      }
      node = node.folders.get(name);
    }
    node.files.push({ ...file, name: parts[parts.length - 1] });
  }
  return root;
}

function countFiles(node) {
  let total = node.files.length;
  for (const child of node.folders.values()) total += countFiles(child);
  return total;
}

function Folder({ node, depth, expanded, toggle, forceOpen, activePath, statusByPath, actions }) {
  const isOpen = forceOpen || expanded.has(node.path);
  const folders = [...node.folders.values()].sort((a, b) => a.name.localeCompare(b.name, 'tr'));
  const files = [...node.files].sort((a, b) => a.name.localeCompare(b.name, 'tr'));
  const indent = { paddingLeft: `${depth * 14 + 6}px` };

  return (
    <li>
      {node.path && (
        <div className="group flex items-center rounded hover:bg-surface-container-high pr-1" style={indent}>
          <button
            type="button"
            onClick={() => toggle(node.path)}
            className="flex-1 min-w-0 flex items-center gap-1 py-0.5 text-left"
            title={node.path}
          >
            <span className="material-symbols-outlined text-[16px] text-on-surface-variant">{isOpen ? 'expand_more' : 'chevron_right'}</span>
            <span className="material-symbols-outlined text-[16px] text-amber-600">{isOpen ? 'folder_open' : 'folder'}</span>
            <span className="truncate">{node.name}</span>
            <span className="ml-auto pl-1 text-[10px] text-on-surface-variant tabular-nums group-hover:hidden">{countFiles(node)}</span>
          </button>
          <span className="hidden group-hover:flex items-center">
            <ActionButton icon="note_add" title={`${node.path} içinde yeni dosya`} onClick={() => actions.onNewFile(node.path)} />
          </span>
        </div>
      )}
      {(isOpen || !node.path) && (
        <ul>
          {folders.map((child) => (
            <Folder
              key={child.path}
              node={child}
              depth={node.path ? depth + 1 : depth}
              expanded={expanded}
              toggle={toggle}
              forceOpen={forceOpen}
              activePath={activePath}
              statusByPath={statusByPath}
              actions={actions}
            />
          ))}
          {files.map((file) => {
            const status = STATUS[statusByPath.get(file.path)];
            return (
              <li key={file.path}>
                <div
                  className={`group flex items-center rounded pr-1 hover:bg-surface-container-high ${activePath === file.path ? 'bg-surface-container-high font-semibold' : ''}`}
                  style={{ paddingLeft: `${(node.path ? depth + 1 : depth) * 14 + 26}px` }}
                >
                  <button type="button" onClick={() => actions.onOpenFile(file)} className="flex-1 min-w-0 flex items-center gap-1 py-0.5 text-left" title={file.path}>
                    <span className="material-symbols-outlined text-[16px] text-sky-700">{iconFor(file.name)}</span>
                    <span className="truncate">{file.name}</span>
                    {status && <span className={`ml-auto pl-1 text-[10px] font-bold ${status.tone} group-hover:hidden`} title={status.title}>{status.letter}</span>}
                  </button>
                  <span className="hidden group-hover:flex items-center gap-0.5">
                    <ActionButton icon="edit" title="Yeniden adlandır / taşı" onClick={() => actions.onRename(file)} />
                    <ActionButton icon="delete" title="Sil" onClick={() => actions.onDelete(file)} />
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </li>
  );
}

export default function FileTree({ files, search, activePath, statusByPath, actions }) {
  const [expanded, setExpanded] = useState(() => new Set(['backend', 'frontend']));
  const query = search.trim().toLowerCase();

  const tree = useMemo(() => {
    const visible = query ? files.filter((file) => file.path.toLowerCase().includes(query)) : files;
    return { root: buildTree(visible), count: visible.length };
  }, [files, query]);

  const toggle = (path) => setExpanded((current) => {
    const next = new Set(current);
    if (next.has(path)) next.delete(path);
    else next.add(path);
    return next;
  });

  if (tree.count === 0) {
    return <p className="text-[12px] text-on-surface-variant p-2">{query ? `“${search}” ile eşleşen dosya yok.` : 'Dosya yok.'}</p>;
  }

  return (
    <div className="flex flex-col min-h-0 flex-1">
      <div className="flex items-center justify-between gap-2 px-1 pb-1 text-[11px] text-on-surface-variant">
        <span>{query ? `${tree.count} eşleşme` : `${tree.count} dosya`}</span>
        {!query && (
          <span className="flex gap-2">
            <button type="button" className="underline" onClick={() => setExpanded(new Set([...collectFolders(tree.root)]))}>Tümünü aç</button>
            <button type="button" className="underline" onClick={() => setExpanded(new Set())}>Tümünü kapat</button>
          </span>
        )}
      </div>
      <ul className="overflow-y-auto text-[12px] font-mono flex-1">
        <Folder
          node={tree.root}
          depth={0}
          expanded={expanded}
          toggle={toggle}
          forceOpen={Boolean(query)}
          activePath={activePath}
          statusByPath={statusByPath}
          actions={actions}
        />
      </ul>
    </div>
  );
}

function collectFolders(node, out = []) {
  for (const child of node.folders.values()) {
    out.push(child.path);
    collectFolders(child, out);
  }
  return out;
}
