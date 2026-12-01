import { NextResponse } from 'next/server'
import { db } from '@/lib/db'

// Prioridad de ordenamiento por tag:
//   0 = cenas principales navideñas (tag contiene "navid", "cena" o "fiestas")
//   1 = guarniciones y postres     (tag contiene "guarnicion" o "postre")
//   2 = especialidad / top         (tag contiene "especial" o "top")
//   3 = resto
// Dentro de cada grupo, los más nuevos primero.
const tagPriority = (tag: string | null): number => {
  const t = (tag ?? '').toLowerCase()
  if (t.includes('navid') || t.includes('cena') || t.includes('fiestas')) return 0
  if (t.includes('guarnicion') || t.includes('postre')) return 1
  if (t.includes('especial') || t.includes('top')) return 2
  return 3
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params
    const business = await db.business.findUnique({
      where: { slug },
      include: { category: true, products: { orderBy: { createdAt: 'desc' } } },
    })
    if (!business || !business.active) {
      return NextResponse.json({ error: 'Negocio no encontrado' }, { status: 404 })
    }

    // Reordenar productos: prioridad por tag, luego por fecha de creación
    const sortedProducts = [...business.products].sort((a, b) => {
      const pa = tagPriority(a.tag)
      const pb = tagPriority(b.tag)
      if (pa !== pb) return pa - pb
      return b.createdAt.getTime() - a.createdAt.getTime()
    })

    return NextResponse.json({ business: { ...business, products: sortedProducts } })
  } catch (e) {
    console.error(e)
    return NextResponse.json({ error: 'Error al obtener el negocio' }, { status: 500 })
  }
}
