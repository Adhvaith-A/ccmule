/* ══════════════════════════════════════════════════════════════════════
   FINOVA AEGIS // Enterprise Intelligence Platform
   Main Application — WebSocket + D3 Force Graph + UI Controllers
   ══════════════════════════════════════════════════════════════════════ */

const API = `http://${location.hostname}:8000`;
const WS_URL = `ws://${location.hostname}:8000/ws`;

/* ═══ State ═══ */
const state = {
  nodes: new Map(),     // id → node data
  edges: new Map(),     // id → edge data
  attacks: new Map(),   // attack_id → attack data
  attackCount: 0,
  attackIndex: 0,
  totalAttacks: 10,
  threatLevel: 0,
  riskScore: 0,
  paused: false,
  autoPlay: false,
  autoTimer: null,
  completed: false,
  sessionId: generateSessionId(),
  selectedAttack: null, // currently focused attack id
  metrics: { txns: 0, suspects: 0, mules: 0, clusters: 0, amount: 0, alerts: 0 },
  filterActive: 'all',
  wsConnected: false,
  simulation: null,
  svg: null,
  zoom: null,
  graphGroup: null,
  width: 0,
  height: 0,
};

function generateSessionId() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let id = 'SES-';
  for (let i = 0; i < 6; i++) id += chars[Math.floor(Math.random() * chars.length)];
  return id;
}

/* ═══ DOM References ═══ */
const $ = id => document.getElementById(id);

/* ═══ Initialization ═══ */
document.addEventListener('DOMContentLoaded', () => {
  initHeader();
  initGraph();
  initThreatBar();
  initRiskBar();
  initFilterBar();
  initControls();
  connectWebSocket();
  startClock();
  startPolling();
  $('session-id').textContent = state.sessionId;
});

/* ═══════════════════════════════════════════════════
   HEADER
   ═══════════════════════════════════════════════════ */
function initHeader() {
  // Threat bar segments
  const bar = $('threat-bar');
  for (let i = 0; i < 10; i++) {
    const seg = document.createElement('div');
    seg.className = 'threat-segment';
    seg.dataset.index = i;
    bar.appendChild(seg);
  }
}

function initThreatBar() {}

function updateThreatLevel(level) {
  state.threatLevel = Math.max(0, Math.min(10, level));
  const segs = document.querySelectorAll('.threat-segment');
  segs.forEach((seg, i) => {
    seg.className = 'threat-segment';
    if (i < state.threatLevel) {
      if (i < 3) seg.classList.add('s-low');
      else if (i < 6) seg.classList.add('s-med');
      else if (i < 9) seg.classList.add('s-high');
      else seg.classList.add('s-crit');
    }
  });
  const label = $('threat-label');
  if (state.threatLevel <= 3) { label.textContent = 'THREAT: LOW'; label.style.color = 'var(--accent)'; }
  else if (state.threatLevel <= 6) { label.textContent = 'THREAT: MED'; label.style.color = 'var(--warning)'; }
  else if (state.threatLevel <= 9) { label.textContent = 'THREAT: HIGH'; label.style.color = 'var(--warning)'; }
  else { label.textContent = 'THREAT: CRIT'; label.style.color = 'var(--danger)'; }
}

function updateAttackCounter(count) {
  state.attackCount = count;
  const el = $('atk-current');
  el.textContent = count;
  el.style.color = count >= 8 ? 'var(--danger)' : count >= 5 ? 'var(--warning)' : 'var(--accent)';
  // Pulse animation
  const ctr = $('attack-counter');
  ctr.classList.add('pulse');
  setTimeout(() => ctr.classList.remove('pulse'), 400);
}

function startClock() {
  const update = () => {
    const now = new Date();
    $('header-clock').textContent = now.toTimeString().split(' ')[0];
  };
  update();
  setInterval(update, 1000);
}

/* ═══════════════════════════════════════════════════
   WEBSOCKET
   ═══════════════════════════════════════════════════ */
let ws = null;
let wsReconnectDelay = 1000;

function connectWebSocket() {
  ws = new WebSocket(WS_URL);

  ws.onopen = () => {
    state.wsConnected = true;
    wsReconnectDelay = 1000;
    const pill = $('status-pill');
    pill.className = 'status-pill connected';
    $('status-text').textContent = 'CONNECTED';
  };

  ws.onmessage = (e) => {
    try {
      const event = JSON.parse(e.data);
      dispatchEvent(event);
    } catch (err) {
      console.warn('WS parse error', err);
    }
  };

  ws.onclose = () => {
    state.wsConnected = false;
    const pill = $('status-pill');
    pill.className = 'status-pill disconnected';
    $('status-text').textContent = 'DISCONNECTED';
    setTimeout(connectWebSocket, wsReconnectDelay);
    wsReconnectDelay = Math.min(wsReconnectDelay * 1.5, 10000);
  };

  ws.onerror = () => ws.close();
}

function dispatchEvent(event) {
  switch (event.type) {
    case 'node_update':       handleNodeUpdate(event.node); break;
    case 'edge_update':       handleEdgeUpdate(event.edge); break;
    case 'attack_identified': handleAttackIdentified(event.attack); break;
    case 'attack_progress':   handleAttackProgress(event); break;
    case 'phase_advance':     handlePhaseAdvance(event); break;
    case 'metric_update':     handleMetricUpdate(event); break;
    case 'alert':             showAlert(event); break;
    case 'ml_reasoning':      addIntelEntry(event.intel); break;
    case 'simulation_complete': handleCompletion(); break;
    case 'batch_update':      handleBatchUpdate(event); break;
  }
}

/* ═══════════════════════════════════════════════════
   EVENT HANDLERS
   ═══════════════════════════════════════════════════ */
function handleNodeUpdate(node) {
  const existing = state.nodes.get(node.id);
  const prevState = existing ? existing.state : 'clean';

  state.nodes.set(node.id, {
    ...existing,
    ...node,
    prevState,
    x: existing?.x,
    y: existing?.y,
    vx: existing?.vx,
    vy: existing?.vy,
  });

  if (prevState !== node.state && prevState !== undefined) {
    firePulseRing(node.id, NODE_STATE_STYLES[node.state]?.stroke || '#2563EB');
  }

  updateGraph();
  updateBadges();
}

function handleEdgeUpdate(edge) {
  state.edges.set(edge.id, edge);
  updateGraph();
  updateBadges();
}

function handleAttackIdentified(attack) {
  state.attacks.set(attack.id, attack);
  updateAttackCounter(state.attacks.size);
  updateThreatLevel(Math.min(10, Math.ceil(state.attacks.size * 10 / state.totalAttacks)));

  // Newspaper drop sequence
  setTimeout(() => {
    createAttackCard(attack);
    drawHull(attack);
    showAlert({
      text: `${ATTACK_META[attack.type]?.display || attack.type} — ${attack.display_name} confirmed`,
      color: attack.color || ATTACK_META[attack.type]?.color || '#2563EB',
    });

    // Pulse all nodes in this attack
    if (attack.nodes_involved) {
      attack.nodes_involved.forEach(nid => {
        firePulseRing(nid, attack.color || '#2563EB');
      });
    }

    // Intel entries
    const msgs = getAttackMessages(attack.type, attack.phase || 6, {
      id: attack.nodes_involved?.[0] || '?',
      hub: attack.nodes_involved?.[0] || '?',
      n: attack.node_count || '?',
      amount: formatAmount(attack.total_amount || 0),
      score: Math.round(attack.confidence || 0),
    });
    const last3 = msgs.slice(-3);
    last3.forEach((msg, i) => {
      setTimeout(() => addIntelEntry({
        level: msg.level,
        text: msg.text,
        context: `${attack.id} // ${ATTACK_META[attack.type]?.short || attack.type} PHASE ${msg.phase}`,
        attack_id: attack.id,
      }), i * 200);
    });

    // Update filter bar
    updateFilterBar();
    updateMetrics({ clusters: state.attacks.size, alerts: state.metrics.alerts + 1 });
  }, 200);

  if (state.attacks.size >= state.totalAttacks) {
    setTimeout(() => handleCompletion(), 1500);
  }
}

function handleAttackProgress(event) {
  const attack = state.attacks.get(event.attack_id);
  if (attack) {
    attack.phase = event.phase;
    attack.confidence = event.confidence;
    if (event.new_nodes) event.new_nodes.forEach(id => {
      if (!attack.nodes_involved.includes(id)) attack.nodes_involved.push(id);
    });
    updateAttackCard(attack);
  }
}

function handlePhaseAdvance(event) {
  handleAttackProgress(event);
}

function handleMetricUpdate(event) {
  updateMetrics(event.delta || event);
}

function handleBatchUpdate(event) {
  if (event.nodes) event.nodes.forEach(n => {
    state.nodes.set(n.id, {
      ...state.nodes.get(n.id),
      ...n,
      x: state.nodes.get(n.id)?.x,
      y: state.nodes.get(n.id)?.y,
    });
  });
  if (event.edges) event.edges.forEach(e => state.edges.set(e.id, e));
  updateGraph();
  updateBadges();
}

/* ═══════════════════════════════════════════════════
   D3 FORCE GRAPH
   ═══════════════════════════════════════════════════ */
function initGraph() {
  const container = $('center-panel');
  state.width = container.clientWidth;
  state.height = container.clientHeight;

  state.svg = d3.select('#graph-svg');

  state.zoom = d3.zoom()
    .scaleExtent([0.3, 4])
    .on('zoom', (event) => {
      state.graphGroup.attr('transform', event.transform);
    });

  state.svg.call(state.zoom);

  state.graphGroup = state.svg.select('#layer-hulls').node().parentNode;
  // Wrap all layers in a zoom group
  const layers = ['layer-hulls','layer-edges','layer-nodes','layer-labels','layer-pulse-rings'];
  const zoomG = state.svg.append('g').attr('id','zoom-group');
  layers.forEach(id => {
    const el = document.getElementById(id);
    zoomG.node().appendChild(el);
  });
  state.graphGroup = zoomG;
  state.svg.call(state.zoom.on('zoom', (event) => {
    zoomG.attr('transform', event.transform);
  }));

  state.simulation = d3.forceSimulation()
    .force('link', d3.forceLink().id(d => d.id).distance(d => {
      if (d.attackType === 'layering') return 160;
      if (d.attackType === 'smurfing') return 80;
      return 120;
    }).strength(0.6))
    .force('charge', d3.forceManyBody().strength(d => {
      if (d.role === 'hub') return -600;
      return -280;
    }))
    .force('center', d3.forceCenter(state.width / 2, state.height / 2))
    .force('collide', d3.forceCollide(d => getNodeRadius(d) + 18))
    .force('bound', () => {
      state.simulation.nodes().forEach(node => {
        const r = getNodeRadius(node) + 10;
        node.x = Math.max(r, Math.min(state.width - r, node.x));
        node.y = Math.max(r, Math.min(state.height - r, node.y));
      });
    })
    .alphaDecay(0.02)
    .velocityDecay(0.4)
    .on('tick', ticked);

  // Resize handler
  window.addEventListener('resize', () => {
    state.width = container.clientWidth;
    state.height = container.clientHeight;
    state.simulation.force('center', d3.forceCenter(state.width / 2, state.height / 2));
    state.simulation.alpha(0.1).restart();
  });
}

function getNodeRadius(d) {
  if (d.role === 'hub') return 18;
  if (d.role === 'source') return 14;
  if (d.role === 'main') return 12;
  if (d.role === 'micro') return 5;
  return 8;
}

function getGlowFilter(nodeState) {
  switch (nodeState) {
    case 'suspicious': case 'flagged': return 'url(#glow-amber)';
    case 'mule': case 'confirmed': return 'url(#glow-red)';
    case 'hub': return 'url(#glow-purple)';
    case 'monitoring': return 'url(#glow-cyan)';
    default: return 'none';
  }
}

function updateGraph() {
  if (state.paused) return;

  const nodes = Array.from(state.nodes.values());
  const edges = Array.from(state.edges.values());

  // Prepare edges with source/target refs
  const edgeData = edges.map(e => ({
    ...e,
    source: e.source_id || e.source,
    target: e.target_id || e.target,
  })).filter(e => state.nodes.has(typeof e.source === 'object' ? e.source.id : e.source)
                && state.nodes.has(typeof e.target === 'object' ? e.target.id : e.target));

  // Update simulation
  state.simulation.nodes(nodes);
  state.simulation.force('link').links(edgeData);
  state.simulation.alpha(0.3).restart();
}

function ticked() {
  const nodes = state.simulation.nodes();
  const edges = state.simulation.force('link').links();

  // ── Edges ──
  const edgeSel = d3.select('#layer-edges')
    .selectAll('line')
    .data(edges, d => d.id || `${d.source?.id || d.source}-${d.target?.id || d.target}`);

  edgeSel.exit().transition().duration(250).attr('opacity', 0).remove();

  const edgeEnter = edgeSel.enter().append('line')
    .attr('opacity', 0)
    .transition().duration(250).attr('opacity', 1);

  const edgeAll = d3.select('#layer-edges').selectAll('line');
  edgeAll
    .attr('x1', d => d.source.x)
    .attr('y1', d => d.source.y)
    .attr('x2', d => d.target.x)
    .attr('y2', d => d.target.y)
    .each(function(d) {
      const style = getEdgeStyle(d);
      d3.select(this)
        .attr('stroke', style.stroke)
        .attr('stroke-width', style.width)
        .attr('stroke-dasharray', style.dash || null)
        .attr('marker-end', 'url(#arrow)');
      if (style.flow) {
        d3.select(this)
          .attr('stroke-dasharray', '8 4')
          .style('animation', 'flow-dash 0.9s linear infinite');
      }
    });

  // Apply dimming filter
  if (state.filterActive !== 'all') {
    edgeAll.attr('opacity', d => {
      const atkIds = d.attack_ids || [];
      return atkIds.some(id => {
        const atk = state.attacks.get(id);
        return atk && atk.type === state.filterActive;
      }) ? 1 : 0.08;
    });
  }

  // ── Nodes ──
  const nodeSel = d3.select('#layer-nodes')
    .selectAll('circle')
    .data(nodes, d => d.id);

  nodeSel.exit().transition().duration(350).attr('r', 0).remove();

  nodeSel.enter().append('circle')
    .attr('r', 0)
    .attr('cursor', 'pointer')
    .on('mouseover', showTooltip)
    .on('mousemove', moveTooltip)
    .on('mouseout', hideTooltip)
    .on('click', handleNodeClick)
    .call(d3.drag()
      .on('start', dragStarted)
      .on('drag', dragged)
      .on('end', dragEnded))
    .transition().duration(350)
    .attr('r', d => getNodeRadius(d));

  const nodeAll = d3.select('#layer-nodes').selectAll('circle');
  nodeAll
    .attr('cx', d => d.x)
    .attr('cy', d => d.y)
    .attr('r', d => getNodeRadius(d))
    .each(function(d) {
      const ns = NODE_STATE_STYLES[d.state] || NODE_STATE_STYLES.clean;
      d3.select(this)
        .attr('fill', ns.fill)
        .attr('stroke', ns.stroke)
        .attr('stroke-width', 2)
        .attr('filter', getGlowFilter(d.state));
    });

  // Apply dimming filter
  if (state.filterActive !== 'all') {
    nodeAll.attr('opacity', d => {
      const atkTypes = d.attack_types || [];
      return atkTypes.includes(state.filterActive) ? 1 : 0.08;
    });
  } else {
    nodeAll.attr('opacity', 1);
  }

  // ── Labels ──
  const labelSel = d3.select('#layer-labels')
    .selectAll('text')
    .data(nodes, d => d.id);

  labelSel.exit().remove();

  labelSel.enter().append('text')
    .attr('font-family', "'Roboto Mono', 'SF Mono', monospace")
    .attr('font-size', '8px')
    .attr('fill', '#1E293B')
    .attr('text-anchor', 'middle')
    .attr('pointer-events', 'none');

  d3.select('#layer-labels').selectAll('text')
    .attr('x', d => d.x)
    .attr('y', d => d.y + getNodeRadius(d) + 12)
    .text(d => d.label || d.id);
}

function getEdgeStyle(d) {
  const edgeState = d.state || 'clean';
  const style = EDGE_STYLES[edgeState] || EDGE_STYLES.clean;
  // Override with attack type style if available
  if (d.attack_ids && d.attack_ids.length > 0) {
    const atk = state.attacks.get(d.attack_ids[0]);
    if (atk) {
      const atkStyle = EDGE_STYLES[atk.type];
      if (atkStyle) return atkStyle;
    }
  }
  return style;
}

/* Drag */
function dragStarted(event, d) {
  if (!event.active) state.simulation.alphaTarget(0.3).restart();
  d.fx = d.x; d.fy = d.y;
}
function dragged(event, d) {
  d.fx = event.x; d.fy = event.y;
}
function dragEnded(event, d) {
  if (!event.active) state.simulation.alphaTarget(0);
  d.fx = null; d.fy = null;
}

/* ═══ Convex Hull ═══ */
function drawHull(attack) {
  const attackNodes = state.simulation.nodes()
    .filter(n => attack.nodes_involved?.includes(n.id));

  if (attackNodes.length < 3) return;

  const points = attackNodes.map(n => [n.x, n.y]);
  const hull = d3.polygonHull(points);
  if (!hull) return;

  const centroid = d3.polygonCentroid(hull);
  const expandedHull = hull.map(([x, y]) => {
    const dx = x - centroid[0], dy = y - centroid[1];
    const len = Math.sqrt(dx * dx + dy * dy) || 1;
    return [x + dx / len * 30, y + dy / len * 30];
  });

  const color = attack.color || ATTACK_META[attack.type]?.color || '#2563EB';

  const hullGroup = d3.select('#layer-hulls');

  hullGroup.append('polygon')
    .attr('points', expandedHull.map(p => p.join(',')).join(' '))
    .attr('fill', color)
    .attr('fill-opacity', 0)
    .attr('stroke', color)
    .attr('stroke-opacity', 0.3)
    .attr('stroke-width', 1)
    .attr('stroke-dasharray', '4 4')
    .attr('class', `hull hull-${attack.id}`)
    .style('animation', 'hull-pulse 3s ease infinite')
    .transition().duration(800).attr('fill-opacity', 0.04);

  // Hull label
  hullGroup.append('text')
    .attr('x', centroid[0])
    .attr('y', centroid[1])
    .attr('text-anchor', 'middle')
    .attr('font-family', "'Roboto Mono', 'SF Mono', monospace")
    .attr('font-size', '9px')
    .attr('fill', color)
    .attr('pointer-events', 'none')
    .attr('opacity', 0)
    .text(`${attack.id} // ${ATTACK_META[attack.type]?.short || attack.type}`)
    .transition().duration(800).attr('opacity', 0.7);
}

/* ═══ Pulse Ring ═══ */
function firePulseRing(nodeId, color) {
  const node = state.nodes.get(nodeId);
  if (!node || !node.x) return;

  const ring = d3.select('#layer-pulse-rings')
    .append('circle')
    .attr('cx', node.x)
    .attr('cy', node.y)
    .attr('r', getNodeRadius(node))
    .attr('fill', 'none')
    .attr('stroke', color)
    .attr('stroke-width', 2)
    .attr('opacity', 0.9);

  ring.transition()
    .duration(700)
    .attr('r', getNodeRadius(node) + 28)
    .attr('opacity', 0)
    .attr('stroke-width', 0.5)
    .remove();
}

/* ═══ Tooltip ═══ */
const STATE_BADGE_STYLES = {
  clean:       { bg: '#F1F5F9', color: '#64748B', label: 'CLEAN' },
  monitoring:  { bg: '#F1F5F9', color: '#475569', label: 'MONITORING' },
  suspicious:  { bg: '#FEF3C7', color: '#B45309', label: 'SUSPICIOUS' },
  flagged:     { bg: '#FFEDD5', color: '#C2410C', label: 'FLAGGED' },
  mule:        { bg: '#FEE2E2', color: '#DC2626', label: 'MULE' },
  confirmed:   { bg: '#DC2626', color: '#FFFFFF', label: 'CONFIRMED' },
  source:      { bg: '#DBEAFE', color: '#1D4ED8', label: 'SOURCE' },
  hub:         { bg: '#E0E7FF', color: '#4338CA', label: 'HUB' },
};

function showTooltip(event, d) {
  const tip = $('node-tooltip');
  const ns = NODE_STATE_STYLES[d.state] || NODE_STATE_STYLES.clean;
  const badge = STATE_BADGE_STYLES[d.state] || STATE_BADGE_STYLES.clean;

  // Remove old brutalist shadow, use clean enterprise border accent
  tip.style.borderColor = ns.stroke;
  tip.style.boxShadow = '';

  $('tip-id').textContent = d.label || d.id;

  // State badge with dynamic color
  const stateBadge = $('tip-state');
  stateBadge.textContent = badge.label;
  stateBadge.style.background = badge.bg;
  stateBadge.style.color = badge.color;

  $('tip-txns').textContent = d.txns || '—';
  $('tip-score').textContent = d.score ? `${Math.round(d.score)}%` : '—';

  const atkTypes = d.attack_types || [];
  $('tip-attacks').textContent = atkTypes.length
    ? `LINKED: ${atkTypes.map(t => (ATTACK_META[t]?.short || t).toUpperCase()).join(', ')}`
    : '';

  tip.classList.add('visible');
  moveTooltip(event);
}

function moveTooltip(event) {
  const tip = $('node-tooltip');
  const rect = $('center-panel').getBoundingClientRect();
  let left = event.clientX - rect.left + 16;
  let top = event.clientY - rect.top - 10;
  // Keep tooltip within viewport
  if (left + 220 > rect.width) left = event.clientX - rect.left - 230;
  if (top + 140 > rect.height) top = event.clientY - rect.top - 140;
  tip.style.left = left + 'px';
  tip.style.top = top + 'px';
}

function hideTooltip() {
  $('node-tooltip').classList.remove('visible');
}

/* ═══════════════════════════════════════════════════
   ATTACK REGISTRY (LEFT PANEL)
   ═══════════════════════════════════════════════════ */
function createAttackCard(attack) {
  const list = $('attack-list');
  const meta = ATTACK_META[attack.type] || { color: '#2563EB', display: attack.type, short: attack.type };
  const color = attack.color || meta.color;
  const phase = attack.phase || 6;
  const phaseTotal = attack.phase_total || 6;
  const confidence = attack.confidence || 0;
  const severity = confidence >= 90 ? 'crit' : confidence >= 70 ? 'high' : 'med';
  const phaseClass = phase >= 5 ? 'phase-confirmed' : phase >= 3 ? 'phase-suspicious' : 'phase-detecting';

  const card = document.createElement('div');
  card.className = `attack-card ${phaseClass}`;
  card.id = `card-${attack.id}`;
  card.style.borderLeftColor = color;

  const phaseDots = Array.from({length: phaseTotal}, (_, i) =>
    `<div class="phase-dot ${i < phase ? 'filled' : ''}" style="color: ${color}"></div>`
  ).join('');

  // Build account chips for the accordion
  const involvedNodes = attack.nodes_involved || [];
  const accountChips = involvedNodes.map(nid =>
    `<span class="account-chip">${nid}</span>`
  ).join('');

  card.innerHTML = `
    <div class="card-top">
      <span class="card-id">${attack.id}</span>
      <div style="display:flex;align-items:center;gap:8px">
        <span class="card-severity sev-${severity}">${severity === 'crit' ? 'CRIT' : severity === 'high' ? 'HIGH' : 'MED'}</span>
        <svg class="card-expand-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
      </div>
    </div>
    <div class="card-name" style="color: ${color}">${meta.display}</div>
    <div class="card-stats">
      <div class="card-stat"><span class="card-stat-label">NODES</span><span class="card-stat-value">${attack.node_count || '—'}</span></div>
      <div class="card-stat"><span class="card-stat-label">EDGES</span><span class="card-stat-value">${attack.edge_count || '—'}</span></div>
      <div class="card-stat"><span class="card-stat-label">AMOUNT</span><span class="card-stat-value">$${formatAmount(attack.total_amount || 0)}</span></div>
      <div class="card-stat"><span class="card-stat-label">CONF</span><span class="card-stat-value">${Math.round(confidence)}%</span></div>
    </div>
    <div class="confidence-track"><div class="confidence-fill" style="width: ${confidence}%; background: ${color}"></div></div>
    <div class="phase-dots">${phaseDots}</div>
    <div class="card-timestamp">
      <span>${new Date().toTimeString().split(' ')[0]}</span>
      <span class="card-status-label" style="color: ${color}">CONFIRMED</span>
    </div>
    <div class="card-detail">
      <div class="card-detail-divider"></div>
      <div class="card-detail-title">INVOLVED ACCOUNTS (${involvedNodes.length})</div>
      <div class="card-account-grid">${accountChips || '<span style="color:var(--text-dim);font-size:11px">No accounts linked</span>'}</div>
    </div>
  `;

  // Click handler for accordion + graph isolation
  card.addEventListener('click', () => toggleAttackFocus(attack.id));

  list.insertBefore(card, list.firstChild);
  updateActiveResolved();
}

function toggleAttackFocus(attackId) {
  if (state.selectedAttack === attackId) {
    // Deselect
    clearAttackFocus();
  } else {
    // Select this attack
    clearAttackFocus();
    state.selectedAttack = attackId;
    const card = $(`card-${attackId}`);
    if (card) card.classList.add('selected');
    focusAttackOnGraph(attackId);
  }
}

function focusAttackOnGraph(attackId) {
  const attack = state.attacks.get(attackId);
  if (!attack) return;
  const involvedSet = new Set(attack.nodes_involved || []);

  // Dim all nodes not in this attack
  d3.select('#layer-nodes').selectAll('circle').each(function(d) {
    const el = d3.select(this);
    if (involvedSet.has(d.id)) {
      el.attr('opacity', 1).attr('stroke-width', 3);
    } else {
      el.attr('opacity', 0.12);
    }
  });

  // Dim all edges not in this attack
  d3.select('#layer-edges').selectAll('line').each(function(d) {
    const el = d3.select(this);
    const atkIds = d.attack_ids || [];
    if (atkIds.includes(attackId)) {
      el.attr('opacity', 1);
    } else {
      el.attr('opacity', 0.06);
    }
  });

  // Dim labels
  d3.select('#layer-labels').selectAll('text').each(function(d) {
    d3.select(this).attr('opacity', involvedSet.has(d.id) ? 1 : 0.1);
  });

  // Dim hulls not for this attack
  d3.select('#layer-hulls').selectAll('.hull').each(function() {
    const el = d3.select(this);
    const isThis = el.attr('class').includes(`hull-${attackId}`);
    el.attr('opacity', isThis ? 1 : 0.05);
  });
}

function clearAttackFocus() {
  state.selectedAttack = null;
  // Remove selected class from all cards
  document.querySelectorAll('.attack-card.selected').forEach(c => c.classList.remove('selected'));

  // Restore full opacity on all graph elements
  d3.select('#layer-nodes').selectAll('circle').attr('opacity', 1).attr('stroke-width', 2);
  d3.select('#layer-edges').selectAll('line').attr('opacity', 1);
  d3.select('#layer-labels').selectAll('text').attr('opacity', 1);
  d3.select('#layer-hulls').selectAll('.hull').attr('opacity', 1);
}

function updateAttackCard(attack) {
  const card = $(`card-${attack.id}`);
  if (!card) return;
  const meta = ATTACK_META[attack.type] || {};
  const color = attack.color || meta.color || '#2563EB';
  const phase = attack.phase || 1;

  // Update confidence
  const fill = card.querySelector('.confidence-fill');
  if (fill) fill.style.width = `${attack.confidence || 0}%`;

  // Update phase dots
  const dots = card.querySelectorAll('.phase-dot');
  dots.forEach((dot, i) => {
    dot.classList.toggle('filled', i < phase);
  });

  // Update card class (preserve selected)
  const isSelected = card.classList.contains('selected');
  card.className = `attack-card ${phase >= 5 ? 'phase-confirmed' : phase >= 3 ? 'phase-suspicious' : 'phase-detecting'}`;
  if (isSelected) card.classList.add('selected');
  card.style.borderLeftColor = color;

  // Update account chips if new nodes appeared
  const involvedNodes = attack.nodes_involved || [];
  const grid = card.querySelector('.card-account-grid');
  if (grid) {
    grid.innerHTML = involvedNodes.map(nid => `<span class="account-chip">${nid}</span>`).join('');
  }
  const countEl = card.querySelector('.card-detail-title');
  if (countEl) countEl.textContent = `INVOLVED ACCOUNTS (${involvedNodes.length})`;
}

function updateActiveResolved() {
  let active = 0, resolved = 0;
  state.attacks.forEach(a => {
    if (a.resolved) resolved++;
    else active++;
  });
  $('active-attacks').textContent = active;
  $('resolved-attacks').textContent = resolved;
}

/* ═══════════════════════════════════════════════════
   METRICS + INTEL (RIGHT PANEL)
   ═══════════════════════════════════════════════════ */
function updateMetrics(delta) {
  for (const [key, value] of Object.entries(delta)) {
    if (key in state.metrics) {
      const oldVal = state.metrics[key];
      state.metrics[key] = typeof value === 'number' && value < 100 && key !== 'txns' && key !== 'amount'
        ? value : (typeof value === 'number' ? value : oldVal);
      const el = $(`mv-${key}`);
      if (el) animateCounter(el, oldVal, state.metrics[key], key === 'amount');
    }
  }
  // Update metric card states
  const suspects = state.metrics.suspects;
  const mc = $('mc-suspects');
  if (mc) {
    mc.className = 'metric-card' + (suspects > 20 ? ' alert' : suspects > 10 ? ' warn' : '');
  }
}

function animateCounter(el, from, to, isMoney = false) {
  if (from === to) return;
  const duration = 600;
  const start = performance.now();

  function step(timestamp) {
    const elapsed = timestamp - start;
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
    const current = Math.round(from + (to - from) * eased);

    if (isMoney) {
      el.textContent = '$' + formatAmount(current);
    } else {
      el.textContent = current.toLocaleString();
    }

    if (progress < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

function formatAmount(val) {
  if (val >= 1000000) return (val / 1000000).toFixed(1) + 'M';
  if (val >= 1000) return (val / 1000).toFixed(0) + 'K';
  return val.toString();
}

/* Risk Score Bar */
function initRiskBar() {
  const bar = $('risk-bar');
  for (let i = 0; i < 10; i++) {
    const seg = document.createElement('div');
    seg.className = 'risk-segment';
    bar.appendChild(seg);
  }
}

function updateRiskScore(score) {
  state.riskScore = Math.max(0, Math.min(100, score));
  const filled = Math.round(state.riskScore / 10);
  const segs = $('risk-bar').children;
  for (let i = 0; i < 10; i++) {
    segs[i].style.background = i < filled
      ? (i < 3 ? 'var(--accent)' : i < 6 ? 'var(--warning)' : i < 9 ? 'var(--warning)' : 'var(--danger)')
      : 'rgba(255,255,255,0.05)';
    segs[i].style.transition = `background 0.4s ease ${i * 40}ms`;
  }
  $('risk-value').textContent = Math.round(state.riskScore) + '%';
  $('risk-value').style.color = state.riskScore > 70 ? 'var(--danger)' : state.riskScore > 40 ? 'var(--warning)' : 'var(--accent)';
}

/* Intel Feed */
function addIntelEntry(intel) {
  const feed = $('intel-feed');
  const levelColors = { info: 'var(--accent)', warn: 'var(--warning)', crit: 'var(--danger)', success: 'var(--success)' };
  const levelLabels = { info: 'INFO', warn: 'WARN', crit: 'CRIT', success: 'SUCCESS' };
  const color = levelColors[intel.level] || 'var(--accent)';

  const entry = document.createElement('div');
  entry.className = 'intel-entry';
  entry.innerHTML = `
    <div class="intel-indicator" style="background: ${color}"></div>
    <div class="intel-content">
      <div class="intel-top">
        <span class="intel-type" style="color: ${color}">${levelLabels[intel.level] || 'INFO'}</span>
        <span class="intel-time">${new Date().toTimeString().split(' ')[0]}</span>
      </div>
      <div class="intel-text">${intel.text}</div>
      ${intel.context ? `<div class="intel-context">${intel.context}</div>` : ''}
    </div>
  `;

  feed.appendChild(entry);
  feed.scrollTop = feed.scrollHeight;
  state.metrics.alerts++;
  animateCounter($('mv-alerts'), state.metrics.alerts - 1, state.metrics.alerts);
}

/* ═══════════════════════════════════════════════════
   ALERT BANNER
   ═══════════════════════════════════════════════════ */
function showAlert(event) {
  const banner = $('alert-banner');
  const color = event.color || 'var(--accent)';
  banner.style.background = hexToRgba(color, 0.08);
  banner.style.borderBottom = `3px solid ${color}`;
  $('alert-blink').style.background = color;
  $('alert-text').style.color = color;
  $('alert-text').textContent = event.text || '';
  banner.classList.add('active');

  // Auto-dismiss after 6 seconds
  clearTimeout(banner._timer);
  banner._timer = setTimeout(() => banner.classList.remove('active'), 6000);
}

$('alert-dismiss')?.addEventListener('click', () => {
  $('alert-banner').classList.remove('active');
});

function hexToRgba(hex, alpha) {
  if (hex.startsWith('var(')) return `rgba(0,200,255,${alpha})`;
  hex = hex.replace('#', '');
  if (hex.length === 3) hex = hex.split('').map(c => c + c).join('');
  const r = parseInt(hex.substr(0, 2), 16);
  const g = parseInt(hex.substr(2, 2), 16);
  const b = parseInt(hex.substr(4, 2), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

/* ═══════════════════════════════════════════════════
   FILTER BAR
   ═══════════════════════════════════════════════════ */
function initFilterBar() {
  $('filter-all').addEventListener('click', () => setFilter('all'));
}

function updateFilterBar() {
  const bar = $('filter-bar');
  // Count nodes per attack type
  const counts = {};
  state.nodes.forEach(n => {
    (n.attack_types || []).forEach(t => counts[t] = (counts[t] || 0) + 1);
  });

  // Update ALL count
  $('fc-all').textContent = state.nodes.size;

  // Remove existing type pills (keep the ALL pill)
  bar.querySelectorAll('.filter-pill:not(#filter-all)').forEach(el => el.remove());

  // Add type pills
  Object.entries(ATTACK_META).forEach(([type, meta]) => {
    if (!state.attacks.size) return;
    const hasAttack = Array.from(state.attacks.values()).some(a => a.type === type);
    if (!hasAttack) return;

    const count = counts[type] || 0;
    const pill = document.createElement('button');
    pill.className = 'filter-pill' + (state.filterActive === type ? ' active' : '');
    pill.style.borderColor = meta.color;
    pill.style.boxShadow = `2px 2px 0px ${meta.color}`;
    pill.style.color = meta.color;
    pill.textContent = `${meta.short} ×${count}`;
    pill.addEventListener('click', () => setFilter(type));
    bar.appendChild(pill);
  });
}

function setFilter(type) {
  state.filterActive = type;
  document.querySelectorAll('.filter-pill').forEach(p => p.classList.remove('active'));
  if (type === 'all') {
    $('filter-all').classList.add('active');
  } else {
    const pills = document.querySelectorAll('.filter-pill');
    pills.forEach(p => {
      if (p.textContent.startsWith(ATTACK_META[type]?.short)) p.classList.add('active');
    });
  }
  // Force re-render
  ticked();
}

/* ═══════════════════════════════════════════════════
   CONTROLS
   ═══════════════════════════════════════════════════ */
function initControls() {
  $('btn-trigger').addEventListener('click', triggerNextAttack);
  $('btn-auto').addEventListener('click', toggleAutoPlay);
  $('btn-pause').addEventListener('click', togglePause);
  $('btn-reset').addEventListener('click', resetState);
  $('btn-export').addEventListener('click', exportSAR);
}

async function triggerNextAttack() {
  if (state.completed || state.attackIndex >= state.totalAttacks) return;

  const btn = $('btn-trigger');
    btn.innerHTML = '<svg class="ctrl-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>RUNNING...';
    btn.disabled = true;

  try {
    const res = await fetch(`${API}/trigger_attack?index=${state.attackIndex}`);
    const data = await res.json();

    if (data.status === 'attack triggered') {
      state.attackIndex++;

      // Map the backend attack name to our semantic type
      const backendName = data.attack_name;
      const attackType = BACKEND_ATTACK_MAP[backendName] || 'fan-in';
      const meta = ATTACK_META[attackType] || {};
      const attackId = `ATK-${String(state.attackIndex).padStart(3, '0')}`;

      // Fetch latest state and build attack event
      const [accountsRes, txRes, latestRes] = await Promise.all([
        fetch(`${API}/accounts`).then(r => r.json()),
        fetch(`${API}/all_transactions`).then(r => r.json()),
        fetch(`${API}/latest_attack`).then(r => r.json()),
      ]);

      const metricsRes = await fetch(`${API}/metrics`).then(r => r.json());
      const susScores = await fetch(`${API}/suspicion_scores`).then(r => r.json());

      // Build node state from latest attack data
      const latestNodes = latestRes.nodes || [];
      const latestEdges = latestRes.edges || [];
      const fraudIds = new Set((latestNodes.filter(n => n.role === 'fraud')).map(n => n.id));

      // Update all nodes from accounts
      const allAccounts = accountsRes || [];
      allAccounts.forEach(acc => {
        const id = String(acc.account_id);
        const isFraud = acc.is_fraud === 1;
        const susScore = susScores[id] || 0;
        let nodeState = 'clean';
        if (isFraud) nodeState = 'confirmed';
        else if (susScore > 0.6) nodeState = 'flagged';
        else if (susScore > 0.3) nodeState = 'suspicious';
        else if (susScore > 0.1) nodeState = 'monitoring';

        const existing = state.nodes.get(id);
        state.nodes.set(id, {
          ...(existing || {}),
          id,
          label: id,
          state: nodeState,
          role: isFraud ? (latestNodes.find(n => n.id === id)?.role === 'fraud' ? 'hub' : 'standard') : 'standard',
          txns: 0,
          score: susScore * 100,
          attack_ids: isFraud ? [attackId] : (existing?.attack_ids || []),
          attack_types: isFraud ? [attackType] : (existing?.attack_types || []),
          amount: 0,
          x: existing?.x,
          y: existing?.y,
        });
      });

      // Build edges from latest attack
      latestEdges.forEach((edge, i) => {
        const edgeId = `E-${edge.source}-${edge.target}-${i}`;
        state.edges.set(edgeId, {
          id: edgeId,
          source_id: String(edge.source),
          target_id: String(edge.target),
          source: String(edge.source),
          target: String(edge.target),
          state: 'mule',
          attack_ids: [attackId],
          amount: edge.amount || 0,
          attackType,
        });
      });

      // Calculate total amount
      const totalAmount = latestEdges.reduce((sum, e) => sum + (e.amount || 0), 0);
      const nodeCount = latestNodes.length;
      const edgeCount = latestEdges.length;

      // Compute confidence from suspicion scores
      const fraudScores = latestNodes.filter(n => n.role === 'fraud').map(n => n.sus_score || 0.8);
      const avgConfidence = fraudScores.length > 0
        ? (fraudScores.reduce((a, b) => a + b, 0) / fraudScores.length) * 100
        : 85;

      // Emit attack_identified
      const attack = {
        id: attackId,
        type: attackType,
        display_name: meta.display || backendName,
        confidence: Math.min(99, Math.round(avgConfidence + Math.random() * 10)),
        phase: 6,
        phase_total: 6,
        nodes_involved: latestNodes.map(n => String(n.id)),
        edges_involved: latestEdges.map((_, i) => `E-${i}`),
        total_amount: totalAmount,
        node_count: nodeCount,
        edge_count: edgeCount,
        color: meta.color,
        severity: avgConfidence > 80 ? 'critical' : 'high',
      };

      handleAttackIdentified(attack);

      // Update metrics
      updateMetrics({
        txns: metricsRes.tx_count || 0,
        suspects: metricsRes.suspicious_count || 0,
        mules: fraudIds.size,
        amount: totalAmount,
      });

      updateRiskScore(Math.min(100, state.attacks.size * 10 + Math.random() * 5));
      updateGraph();

      // Phase-based intel messages (staggered)
      for (let phase = 1; phase <= 6; phase++) {
        const msg = getPhaseMessage(attackType, phase, {
          id: latestNodes[0]?.id || '?',
          hub: latestNodes[0]?.id || '?',
          n: String(nodeCount),
          amount: formatAmount(totalAmount),
          score: String(Math.round(avgConfidence)),
          t: String(Math.round(Math.random() * 5 + 2)),
          chain: latestNodes.slice(0, 3).map(n => n.id).join('→'),
          channels: 'UPI, NEFT, IMPS',
          device: 'D999',
          val: (Math.random() * 0.5).toFixed(2),
          hz: (Math.random() * 3 + 1).toFixed(1),
          a: latestNodes[0]?.id || '?',
          b: latestNodes[1]?.id || '?',
          threshold: '10000',
        });
        if (msg) {
          setTimeout(() => addIntelEntry({
            level: msg.level,
            text: msg.text,
            context: `${attackId} // ${meta.short || attackType} PHASE ${phase}`,
            attack_id: attackId,
          }), phase * 300);
        }
      }
    }
  } catch (err) {
    console.error('Attack trigger failed:', err);
    addIntelEntry({ level: 'crit', text: `Attack trigger failed: ${err.message}` });
  } finally {
    btn.innerHTML = '<svg class="ctrl-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 3 19 12 5 21 5 3"/></svg>TRIGGER';
    btn.disabled = false;
  }
}

function toggleAutoPlay() {
  state.autoPlay = !state.autoPlay;
  const btn = $('btn-auto');

  if (state.autoPlay) {
    btn.classList.add('active');
    btn.innerHTML = '<svg class="ctrl-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>STOP';
    runAutoPlay();
  } else {
    btn.classList.remove('active');
    btn.innerHTML = '<svg class="ctrl-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>AUTO';
    clearTimeout(state.autoTimer);
  }
}

function runAutoPlay() {
  if (!state.autoPlay || state.completed) return;
  triggerNextAttack().then(() => {
    if (state.autoPlay && !state.completed) {
      // Stagger: first 2 attacks slower, then faster
      const delay = state.attackIndex <= 2 ? 8000 : state.attackIndex <= 5 ? 5000 : 3000;
      state.autoTimer = setTimeout(runAutoPlay, delay);
    }
  });
}

function togglePause() {
  state.paused = !state.paused;
  const btn = $('btn-pause');
  if (state.paused) {
    btn.classList.add('active');
    btn.innerHTML = '<svg class="ctrl-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 3 19 12 5 21 5 3"/></svg>RESUME';
    state.simulation.stop();
  } else {
    btn.classList.remove('active');
    btn.innerHTML = '<svg class="ctrl-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>PAUSE';
    state.simulation.alpha(0.3).restart();
  }
}

async function resetState() {
  try {
    await fetch(`${API}/reset_state`);
    state.nodes.clear();
    state.edges.clear();
    state.attacks.clear();
    state.attackCount = 0;
    state.attackIndex = 0;
    state.completed = false;
    state.paused = false;
    state.autoPlay = false;
    state.filterActive = 'all';
    state.metrics = { txns: 0, suspects: 0, mules: 0, clusters: 0, amount: 0, alerts: 0 };
    clearTimeout(state.autoTimer);

    // Clear DOM
    $('attack-list').innerHTML = '';
    $('intel-feed').innerHTML = '';
    d3.select('#layer-hulls').selectAll('*').remove();
    d3.select('#layer-edges').selectAll('*').remove();
    d3.select('#layer-nodes').selectAll('*').remove();
    d3.select('#layer-labels').selectAll('*').remove();
    d3.select('#layer-pulse-rings').selectAll('*').remove();

    // Reset UI
    updateAttackCounter(0);
    updateThreatLevel(0);
    updateRiskScore(0);
    updateMetrics({ txns: 0, suspects: 0, mules: 0, clusters: 0, amount: 0, alerts: 0 });
    $('completion-banner').classList.remove('active');
    $('filter-bar').style.display = 'flex';
    $('btn-export').classList.add('hidden');
    $('btn-auto').classList.remove('active');
    $('btn-auto').innerHTML = '<svg class="ctrl-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>AUTO';
    $('btn-pause').classList.remove('active');
    $('btn-pause').innerHTML = '<svg class="ctrl-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>PAUSE';
    updateActiveResolved();

    // Generate fresh session ID on reset
    state.sessionId = generateSessionId();
    $('session-id').textContent = state.sessionId;

    // Clear attack focus
    clearAttackFocus();

    addIntelEntry({ level: 'info', text: `System reset. New session: ${state.sessionId}. Ready for simulation.` });
  } catch (err) {
    console.error('Reset failed:', err);
  }
}

function exportSAR() {
  const report = {
    title: 'SUSPICIOUS ACTIVITY REPORT — AUTO-GENERATED',
    generated: new Date().toISOString(),
    session: state.sessionId,
    total_attacks: state.attacks.size,
    attacks: Array.from(state.attacks.values()).map(a => ({
      id: a.id,
      type: a.type,
      display_name: a.display_name,
      confidence: a.confidence,
      node_count: a.node_count,
      edge_count: a.edge_count,
      total_amount: a.total_amount,
      nodes_involved: a.nodes_involved,
    })),
    metrics: { ...state.metrics },
    total_nodes: state.nodes.size,
    total_edges: state.edges.size,
  };

  const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sentinel-fin-sar-${state.sessionId}.json`;
  a.click();
  URL.revokeObjectURL(url);

  addIntelEntry({ level: 'success', text: 'SAR report exported successfully.' });
}

/* ═══════════════════════════════════════════════════
   COMPLETION STATE
   ═══════════════════════════════════════════════════ */
function handleCompletion() {
  if (state.completed) return;
  state.completed = true;

  // 1. Stop force simulation
  state.simulation.alpha(0);

  // 2. Canvas blink
  const svg = $('graph-svg');
  svg.style.animation = 'canvas-blink 0.8s ease';
  setTimeout(() => svg.style.animation = '', 800);

  // 3. All hulls pulse
  d3.selectAll('.hull').each(function() {
    const el = d3.select(this);
    el.transition().duration(400)
      .attr('fill-opacity', 0.2)
      .transition().duration(400)
      .attr('fill-opacity', 0.08);
  });

  // 4. Completion banner
  setTimeout(() => {
    $('filter-bar').style.display = 'none';
    $('completion-banner').classList.add('active');
  }, 600);

  // 5. Resolve all attack cards
  state.attacks.forEach(a => {
    a.resolved = true;
    const card = $(`card-${a.id}`);
    if (card) {
      card.className = 'attack-card phase-resolved';
      card.style.borderColor = 'var(--success)';
      card.style.boxShadow = '4px 4px 0px var(--success)';
    }
  });
  updateActiveResolved();

  // 6. Final intel entry
  const totalAmount = Array.from(state.attacks.values()).reduce((s, a) => s + (a.total_amount || 0), 0);
  addIntelEntry({
    level: 'success',
    text: `SIMULATION COMPLETE. ${state.attacks.size}/${state.totalAttacks} attack patterns identified. Total flagged: $${formatAmount(totalAmount)}.`,
    context: 'Recommended action: SAR filing + law enforcement referral.',
  });

  // 7. Show export & SAR summary
  $('btn-export').classList.remove('hidden');
  showSARSummary();

  // Stop auto-play
  state.autoPlay = false;
  clearTimeout(state.autoTimer);
  $('btn-auto').classList.remove('active');
  $('btn-auto').innerHTML = '<svg class="ctrl-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>AUTO';
}

function showSARSummary() {
  const feed = $('intel-feed');
  const totalAmount = Array.from(state.attacks.values()).reduce((s, a) => s + (a.total_amount || 0), 0);
  const totalNodes = new Set();
  state.attacks.forEach(a => (a.nodes_involved || []).forEach(n => totalNodes.add(n)));

  let attackRows = '';
  state.attacks.forEach(a => {
    const meta = ATTACK_META[a.type] || {};
    attackRows += `<div class="sar-attack-row">
      <span style="color: ${meta.color || '#2563EB'}">${meta.short || a.type} ×1</span>
      <span>$${formatAmount(a.total_amount || 0)}</span>
    </div>`;
  });

  const sarHTML = `
    <div class="sar-card">
      <div class="sar-title">SUSPICIOUS ACTIVITY REPORT</div>
      <div class="sar-subtitle">AUTO-GENERATED SUMMARY</div>
      <div class="sar-divider"></div>
      <div class="sar-row"><span class="sar-row-label">TOTAL ATTACKS</span><span class="sar-row-value">${state.attacks.size}</span></div>
      <div class="sar-row"><span class="sar-row-label">TOTAL AMOUNT</span><span class="sar-row-value">$${formatAmount(totalAmount)}</span></div>
      <div class="sar-row"><span class="sar-row-label">NODES FLAGGED</span><span class="sar-row-value">${totalNodes.size}</span></div>
      <div class="sar-row"><span class="sar-row-label">SESSION</span><span class="sar-row-value">${state.sessionId}</span></div>
      <div class="sar-divider"></div>
      ${attackRows}
      <div class="sar-divider"></div>
      <div class="sar-buttons">
        <button class="ctrl-btn primary" onclick="exportSAR()"><svg class="ctrl-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>EXPORT JSON</button>
      </div>
    </div>
  `;

  const container = document.createElement('div');
  container.innerHTML = sarHTML;
  container.style.animation = 'entry-in 0.5s ease forwards';
  feed.appendChild(container);
  feed.scrollTop = feed.scrollHeight;
}

/* ═══════════════════════════════════════════════════
   GRAPH BADGES
   ═══════════════════════════════════════════════════ */
function updateBadges() {
  $('badge-nodes').textContent = state.nodes.size;
  $('badge-edges').textContent = state.edges.size;
  $('badge-clusters').textContent = state.attacks.size;

  // Phase label
  if (state.completed) {
    $('badge-phase').textContent = 'COMPLETE';
  } else if (state.attacks.size > 0) {
    $('badge-phase').textContent = `ATK ${state.attackIndex}/${state.totalAttacks}`;
  } else {
    $('badge-phase').textContent = 'IDLE';
  }
}

/* ═══════════════════════════════════════════════════
   POLLING (REST fallback)
   ═══════════════════════════════════════════════════ */
async function startPolling() {
  // Initial data load - populate nodes from accounts
  try {
    const [accounts, metrics, susScores] = await Promise.all([
      fetch(`${API}/accounts`).then(r => r.json()),
      fetch(`${API}/metrics`).then(r => r.json()),
      fetch(`${API}/suspicion_scores`).then(r => r.json()),
    ]);

    if (accounts && accounts.length) {
      // Only add a subset for initial graph (not all 500)
      const subset = accounts.slice(0, 60);
      subset.forEach(acc => {
        const id = String(acc.account_id);
        const sus = susScores[id] || 0;
        state.nodes.set(id, {
          id,
          label: id,
          state: sus > 0.5 ? 'suspicious' : sus > 0.2 ? 'monitoring' : 'clean',
          role: 'standard',
          txns: 0,
          score: sus * 100,
          attack_ids: [],
          attack_types: [],
        });
      });

      updateGraph();
      updateMetrics({
        txns: metrics.tx_count || 0,
        suspects: metrics.suspicious_count || 0,
      });
    }
  } catch (err) {
    console.warn('Initial poll failed:', err);
  }

  // Continuous polling for transactions to build edges
  setInterval(async () => {
    if (state.paused) return;
    try {
      const txRes = await fetch(`${API}/transactions`).then(r => r.json());
      const metricsRes = await fetch(`${API}/metrics`).then(r => r.json());

      // Add recent transaction edges
      if (txRes && txRes.length) {
        const recent = txRes.slice(-20);
        recent.forEach(tx => {
          const sid = String(tx.sender);
          const rid = String(tx.receiver);
          if (state.nodes.has(sid) && state.nodes.has(rid)) {
            const eid = `E-${tx.transaction_id || sid + '-' + rid}`;
            if (!state.edges.has(eid)) {
              state.edges.set(eid, {
                id: eid,
                source_id: sid,
                target_id: rid,
                source: sid,
                target: rid,
                state: tx.is_attack ? 'mule' : 'clean',
                attack_ids: [],
                amount: tx.amount || 0,
              });
            }
          }
        });

        // Prune old clean edges to keep graph manageable
        if (state.edges.size > 300) {
          const edgeArr = Array.from(state.edges.entries());
          const cleanEdges = edgeArr.filter(([_, e]) => e.state === 'clean');
          const toRemove = cleanEdges.slice(0, cleanEdges.length - 100);
          toRemove.forEach(([id]) => state.edges.delete(id));
        }
      }

      updateMetrics({ txns: metricsRes.tx_count || 0 });
      updateGraph();
    } catch (err) {
      // Silent fail on poll
    }
  }, 3000);
}

/* ═══════════════════════════════════════════════════
   INVESTIGATION PANEL & ML DIAGNOSTICS (Appended)
   ═══════════════════════════════════════════════════ */

function handleNodeClick(event, d) {
  // Prevent drag interference
  if (event.defaultPrevented) return;
  
  // Show investigation panel
  const overview = document.getElementById('overview-section');
  const invPanel = document.getElementById('investigation-section');
  
  overview.classList.add('hidden-slide');
  setTimeout(() => {
    overview.classList.add('hidden');
    invPanel.classList.remove('hidden');
    // Force reflow
    void invPanel.offsetWidth;
    invPanel.classList.remove('hidden-slide');
  }, 300);

  // Populate data
  populateInvestigationPanel(d);
}

function initializeUI() {
  // Bind close buttons
  document.getElementById('btn-inv-back')?.addEventListener('click', () => {
    const overview = document.getElementById('overview-section');
    const invPanel = document.getElementById('investigation-section');
    
    invPanel.classList.add('hidden-slide');
    setTimeout(() => {
      invPanel.classList.add('hidden');
      overview.classList.remove('hidden');
      void overview.offsetWidth;
      overview.classList.remove('hidden-slide');
    }, 300);
  });

  document.getElementById('btn-ml-metrics')?.addEventListener('click', () => {
    document.getElementById('center-panel').style.filter = 'blur(4px)';
    document.getElementById('ml-modal').classList.remove('hidden');
    populateMLModal();
  });

  document.getElementById('btn-ml-close')?.addEventListener('click', () => {
    document.getElementById('center-panel').style.filter = 'none';
    document.getElementById('ml-modal').classList.add('hidden');
  });

  // Tab logic
  document.querySelectorAll('.ml-tab').forEach(tab => {
    tab.addEventListener('click', (e) => {
      document.querySelectorAll('.ml-tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.ml-tab-pane').forEach(p => p.classList.remove('active'));
      
      e.target.classList.add('active');
      document.getElementById(e.target.dataset.target).classList.add('active');
    });
  });
}

function PxNumber(seed) {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}

function populateInvestigationPanel(d) {
  const seed = parseInt(d.id.replace(/\D/g, '')) || 0;
  
  // Header
  document.getElementById('inv-node-id').textContent = d.id;
  const roleBadge = document.getElementById('inv-role-badge');
  const riskBadge = document.getElementById('inv-risk-badge');
  
  let role = 'STANDARD';
  if (d.role === 'fraud') role = 'DISTRIBUTOR MULE';
  if (d.role === 'hub') role = 'AGGREGATION HUB';
  if (d.state === 'clean') role = 'RETAIL ACCOUNT';
  
  roleBadge.textContent = 'ROLE: ' + role;
  riskBadge.textContent = 'RISK: ' + (d.score || 0).toFixed(1) + '%';
  riskBadge.className = 'inv-risk-badge ' + (d.score > 80 ? 's-crit' : d.score > 50 ? 's-high' : 's-low');
  if(d.score > 80) { riskBadge.style.background = '#DC2626'; riskBadge.style.color = '#fff'; }
  else { riskBadge.style.background = 'var(--danger-dim)'; riskBadge.style.color = '#B91C1C'; }

  // SHAP Values (Deterministic Mock)
  const features = ['Transaction Velocity', 'Indegree Spike', 'Outdegree Centrality', 'Age/Balance Ratio', 'Geographic Anomaly', 'Network Density'];
  const shapTarget = document.getElementById('shap-container');
  shapTarget.innerHTML = '';
  
  for(let i=0; i<3; i++) {
    const fIdx = Math.floor(PxNumber(seed + i) * features.length);
    const score = (PxNumber(seed * (i+1)) * (d.score/100) * 0.4) + 0.1;
    const isPositive = PxNumber(seed + i + 10) > 0.2; // mostly positive contribution to risk
    
    const row = document.createElement('div');
    row.className = 'shap-row';
    row.innerHTML = `
      <span class="shap-label" title="${features[fIdx]}">${features[fIdx]}</span>
      <div class="shap-bar-bg">
        <div style="width: ${score * 100}%; background: ${isPositive ? (d.score>50?'var(--danger)':'var(--warning)') : 'var(--accent)'};"></div>
      </div>
      <span class="shap-val">${isPositive?'+':'-'}${(score).toFixed(2)}</span>
    `;
    shapTarget.appendChild(row);
  }

  // Drift
  const driftPill = document.getElementById('drift-pill');
  const driftText = document.getElementById('drift-text');
  const driftInd = driftPill.querySelector('.drift-indicator');
  
  if (d.score > 70) {
    driftText.textContent = 'HIGH DRIFT DETECTED';
    driftInd.style.background = 'var(--danger)';
    driftPill.style.color = 'var(--danger)';
  } else if (d.score > 30) {
    driftText.textContent = 'MINOR DEVIATION';
    driftInd.style.background = 'var(--warning)';
    driftPill.style.color = 'var(--warning)';
  } else {
    driftText.textContent = 'STABLE / BASELINE';
    driftInd.style.background = 'var(--success)';
    driftPill.style.color = 'var(--text-main)';
  }

  // History Timeline
  const timeTarget = document.getElementById('timeline-container');
  timeTarget.innerHTML = '';
  const events = [];
  events.push({ time: '-30 Days', desc: 'Account opened via digital onboarding' });
  if (d.score > 20) events.push({ time: '-14 Days', desc: 'First cross-border transfer received ($450)' });
  if (d.score > 50) events.push({ time: '-2 Days', desc: 'High velocity transaction burst flagged' });
  if (d.score > 80) events.push({ time: 'Just Now', desc: 'Added to ' + (d.attack_types?.[0] || 'mule') + ' cluster' });
  
  events.reverse().forEach(ev => {
    const item = document.createElement('div');
    item.className = 'timeline-item';
    item.innerHTML = `
      <div class="timeline-time">${ev.time}</div>
      <div class="timeline-event">${ev.desc}</div>
    `;
    timeTarget.appendChild(item);
  });
}

function populateMLModal() {
  const tp = Math.floor(state.nodes.size * 0.15) || 487;
  const tn = Math.floor(state.nodes.size * 0.8) || 2000;
  const fp = 12; // Typical enterprise noise
  const fn = 3;
  
  document.getElementById('mat-tn').textContent = tn;
  document.getElementById('mat-tp').textContent = tp;
  document.getElementById('mat-fp').textContent = fp;
  document.getElementById('mat-fn').textContent = fn;
}

// Ensure init is run
document.addEventListener('DOMContentLoaded', initializeUI);

