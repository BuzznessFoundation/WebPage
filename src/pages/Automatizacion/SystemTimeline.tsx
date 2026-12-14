import { Fragment } from 'react'

interface TimelineNode {
    id: string
    label: string
    badge: string
    act: number
}

const TIMELINE_NODES: TimelineNode[] = [
    { id: 'shopify', label: 'Shopify', badge: 'pedido', act: 1 },
    { id: 'n8n', label: 'n8n', badge: 'recibe aviso', act: 2 },
    { id: 'odoo-inventario', label: 'Odoo · inventario', badge: 'stock −1', act: 2 },
    { id: 'sii-boleta', label: 'SII · boleta', badge: '#1234', act: 3 },
    { id: 'odoo-despacho', label: 'Odoo · despacho', badge: 'orden de salida', act: 4 },
    { id: 'whatsapp', label: 'WhatsApp', badge: 'mensaje al cliente', act: 4 },
]

type NodeState = 'pending' | 'current' | 'done'

/**
 * Línea de tiempo del sistema por acto.
 *
 * Los nodos son texto real; los conectores SVG y el pulso son decoración
 * (aria-hidden). `--act-progress` (0→1) lo actualiza StoryScrub desde el
 * scroll o desde `video.currentTime` en modo play; en estático vale 1.
 */
export function SystemTimeline({ actIndex }: { actIndex: number }) {
    const actNumber = actIndex + 1

    return (
        <div
            className="auto-timeline"
            role="list"
            aria-label="Línea de tiempo del sistema"
            data-act={String(actNumber)}
        >
            {TIMELINE_NODES.map((node, index) => {
                const state: NodeState =
                    actNumber === 5 || node.id === 'shopify'
                        ? 'done'
                        : node.act < actNumber
                          ? 'done'
                          : node.act === actNumber
                            ? 'current'
                            : 'pending'
                const connectorState: NodeState | null =
                    index === 0
                        ? null
                        : actNumber === 5
                          ? 'done'
                          : node.act < actNumber
                            ? 'done'
                            : node.act === actNumber
                              ? 'current'
                              : 'pending'

                return (
                    <Fragment key={node.id}>
                        {index > 0 && (
                            <span
                                className="auto-tl-connector"
                                data-i={index}
                                data-state={connectorState ?? undefined}
                                aria-hidden="true"
                            >
                                <svg
                                    viewBox="0 0 40 16"
                                    preserveAspectRatio="none"
                                    aria-hidden="true"
                                    focusable="false"
                                >
                                    <line
                                        className="auto-tl-line"
                                        x1="0"
                                        y1="8"
                                        x2="40"
                                        y2="8"
                                        pathLength={1}
                                    />
                                </svg>
                                <i className="auto-tl-pulse" />
                            </span>
                        )}
                        <div
                            className="auto-tl-node"
                            role="listitem"
                            data-node={node.id}
                            data-state={state}
                            data-i={index}
                            aria-hidden={state === 'pending' ? true : undefined}
                        >
                            <span className="auto-tl-main">
                                <span className="auto-tl-dot" aria-hidden="true">
                                    {state === 'done' ? '✓' : ''}
                                </span>
                                <span className="auto-tl-name">{node.label}</span>
                            </span>
                            <span className="auto-tl-badge">{node.badge}</span>
                        </div>
                    </Fragment>
                )
            })}
        </div>
    )
}
