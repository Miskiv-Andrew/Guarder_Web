// Координаты под курсором мыши (Г2) — в правом нижнем углу карты,
// над подписью об авторстве подложки.
//
// У компонента своё состояние (pos): при каждом движении мыши
// перерисовывается только эта маленькая надпись, а не вся карта
// с сотнями точек.
//
// Параметры (props):
//   map — карта Leaflet (или null, пока карта не готова).

import { useEffect, useState } from 'react'

function CursorCoords({ map }) {
  // Где курсор: { lat, lng } или null — курсор не над картой.
  const [pos, setPos] = useState(null)

  useEffect(() => {
    if (!map) return
    // mousemove — мышь двигается над картой; event.latlng — координаты под ней.
    // mouseout — мышь ушла с карты: надпись прячем.
    // setPos здесь вызывается из обработчика события, а не прямо в теле
    // useEffect, — так правила ESLint разрешают.
    const onMove = (event) => setPos(event.latlng)
    const onOut = () => setPos(null)
    map.on('mousemove', onMove)
    map.on('mouseout', onOut)
    return () => {
      map.off('mousemove', onMove)
      map.off('mouseout', onOut)
    }
  }, [map])

  if (!pos) return null

  // 5 знаков после точки — около 1 метра: точнее курсором всё равно не попасть.
  return (
    <div className="gv-map-coords">
      {pos.lat.toFixed(5)}, {pos.lng.toFixed(5)}
    </div>
  )
}

export default CursorCoords