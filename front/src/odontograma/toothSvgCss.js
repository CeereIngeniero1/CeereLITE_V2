/** Reglas de trazo del diente. Van dentro del SVG para que el JPG las conserve. */
export const TOOTH_SVG_CSS = `
.zone { stroke: #94a3b8; stroke-width: 1.6; }
.zone-resinaIndicada, .zone-resinaDesadaptada, .zone-sellante { stroke-width: 2.6; }
.zone-resinaIndicada, .zone-resinaDesadaptada, .zone-amalgamaDesadaptada, .zone-caries { stroke: #991b1b; }
.zone-resinaBuenEstado, .zone-amalgamaBuenEstado, .zone-obturacion { stroke: #1e3a8a; }
.zone-sellante { stroke: #0f766e; }
.mark-slash { stroke: #dc2626; stroke-width: 2.2; stroke-linecap: round; }
.zone-letter { font-size: 11px; font-family: "Segoe UI", system-ui, sans-serif; font-weight: 600; }
.mark-endo, .mark-endo-planned { stroke-width: 3; }
.mark-endo { stroke: #0f172a; }
.mark-endo-planned { stroke: #dc2626; stroke-dasharray: 6 4; }
.mark-root { fill: #dc2626; stroke: #991b1b; stroke-width: 1.5; }
.mark-fracture { fill: none; stroke: #dc2626; stroke-width: 3.5; stroke-linejoin: round; stroke-linecap: round; }
.mark-crown, .mark-crown-bad { fill: none; stroke-width: 3.5; }
.mark-crown { stroke: #1d4ed8; }
.mark-crown-bad { stroke: #dc2626; stroke-dasharray: 7 4; }
.mark-sound { fill: none; stroke: #16a34a; stroke-width: 6; stroke-linecap: round; stroke-linejoin: round; }
.mark-absent, .mark-extract { fill: none; stroke-width: 5; stroke-linecap: round; }
.mark-absent { stroke: #1d4ed8; }
.mark-extract { stroke: #dc2626; }
.mark-clinical-absent { fill: none; stroke: #475569; stroke-width: 4; stroke-linecap: round; }
.mark-implant { stroke: #334155; stroke-width: 2; fill: #e2e8f0; }
.mark-implant line { fill: none; }
`
