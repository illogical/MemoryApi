export type Evidence = { id: string, project: string, tool: string, content: string };
export type Query = { id: string, kind: string, text: string, expected: string[] };
export type Hit = Evidence & { score: number };

// Two projects per topic deliberately share vocabulary and have different decisions.
const topics = [
    ['Orbit', 'Mirage', 'SQLite', 'MariaDB', 'database', 'offline access', 'replication', 'Where are records persisted', 'data store'],
    ['Spruce', 'Basil', 'Whisper', 'Vosk', 'transcription', 'accent recognition', 'low RAM usage', 'What converts speech into text', 'voice recognition'],
    ['Prism', 'Slate', 'WebP', 'JPEG', 'thumbnail format', 'transparency', 'legacy browser support', 'How are preview images encoded', 'image format'],
    ['Moss', 'Cliff', 'WireGuard', 'OpenVPN', 'VPN', 'mobile roaming', 'existing certificates', 'How do we tunnel network traffic', 'remote networking'],
    ['Glade', 'Acorn', 'GitLab', 'Forgejo', 'repository host', 'built-in CI', 'low resource use', 'Where does the source code live', 'version control'],
    ['Orchid', 'Daisy', 'Mosquitto', 'RabbitMQ', 'message broker', 'tiny devices', 'routing rules', 'What handles asynchronous messages', 'event delivery'],
    ['Vista', 'Peak', 'Caddy', 'Nginx', 'reverse proxy', 'automatic TLS', 'existing scripts', 'What forwards incoming web requests', 'web routing'],
    ['CoralBay', 'Sundial', 'Kotlin', 'Flutter', 'mobile framework', 'native widgets', 'iOS support', 'What powers the phone app', 'mobile UI'],
    ['Pavilion', 'Rapids', 'Zigbee', 'ZWave', 'sensor protocol', 'mesh coverage', 'reduced interference', 'How do the sensors communicate', 'radio standard'],
    ['Hearth', 'Compass', 'Rsync', 'Restic', 'backup tool', 'simple mirroring', 'deduplication', 'What copies files for disaster recovery', 'data protection']
];

export function retrievalCases() {
    const records: Evidence[] = [];
    const queries: Query[] = [];
    for (const [a, b, first, second, subject, whyA, whyB, paraphrase, alias] of topics) {
        for (const [project, tool, reason, previous] of [[a, first, whyA, second], [b, second, whyB, first]]) {
            const id = project + '-current';
            const rationale = project + '-reason';
            records.push(
                { id, project, tool, content: `${project} now uses ${tool} as its ${subject}.` },
                { id: rationale, project, tool, content: `We chose ${tool} for ${project} because of ${reason}.` },
                { id: project + '-old', project, tool: previous, content: `${project} previously used ${previous} for ${subject} and retired it.` }
            );
            queries.push(
                { id: project + '-exact', kind: 'exact', text: `What is the current ${subject} for ${project}?`, expected: [id] },
                { id: project + '-para', kind: 'paraphrase', text: `${paraphrase} in ${project}?`, expected: [id] },
                { id: project + '-why', kind: 'reason', text: `Why was ${tool} selected for ${project}?`, expected: [rationale] },
                { id: project + '-change', kind: 'change', text: `Which ${alias} replaced ${previous} in ${project}?`, expected: [id] }
            );
        }
        const sibling = a + 'Lab';
        records.push({ id: sibling, project: sibling, tool: first, content: `${sibling} adopted ${first} for its prototype.` });
        queries.push(
            { id: a + '-reuse', kind: 'related', text: `Which other project adopted the same ${subject} as ${a} for its prototype?`, expected: [sibling] },
            { id: a + '-missing', kind: 'absent', text: `What ${subject} does Unknown-${first} use?`, expected: [] },
            { id: b + '-ambiguous', kind: 'ambiguous', text: `What is our current ${subject}?`, expected: [] }
        );
    }
    return { records, queries };
}

export function unit(vector: number[]) {
    const length = Math.hypot(...vector);
    if (!Number.isFinite(length) || !length) throw Error('Invalid embedding');
    return vector.map(value => value / length);
}

export function cosine(a: number[], b: number[]) {
    if (a.length !== b.length) throw Error('Embedding dimensions differ');
    return a.reduce((sum, value, i) => sum + value * b[i], 0);
}

export function rank(hits: Hit[]) {
    return [...hits].sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
}

export function mentions(text: string, entity: string) {
    return text.toLowerCase().split(/[^a-z0-9]+/).includes(entity.toLowerCase());
}

export function expand(all: Hit[], seeds: Hit[]) {
    const neighbors = all.filter(hit => !seeds.includes(hit) && seeds.slice(0, 2).some(seed =>
        hit.project === seed.project || hit.tool === seed.tool));
    return [...seeds, ...neighbors.slice(0, 5)];
}

export function rerank(text: string, candidates: Hit[]) {
    if (/\bother project\b/i.test(text)) {
        const anchor = candidates.find(hit => mentions(text, hit.project));
        if (anchor) {
            return rank(candidates.map(hit => ({
                ...hit, score: hit.score + Number(hit.project !== anchor.project && hit.tool === anchor.tool)
            })));
        }
    }
    return rank(candidates.map(hit => ({ ...hit, score: hit.score +
        (mentions(text, hit.project) ? 1 : 0) + (mentions(text, hit.tool) ? 0.1 : 0) })));
}

export function judge(query: Query, ids: string[]) {
    const position = ids.findIndex(id => query.expected.includes(id));
    return { first: position === 0, found: position >= 0, reciprocal: position < 0 ? 0 : 1 / (position + 1),
        unwanted: !query.expected.length && ids.length > 0 };
}

export function validateSelection(content: string, hits: Hit[]) {
    const ids = JSON.parse(content)?.ids;
    if (!Array.isArray(ids) || new Set(ids).size !== ids.length || ids.some(id => !hits.some(hit => hit.id === id))) {
        throw Error('Invalid selection');
    }
    return ids as string[];
}
