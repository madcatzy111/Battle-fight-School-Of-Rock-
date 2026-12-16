import { gunzipSync } from 'three/examples/jsm/libs/fflate.module.js'

self.onmessage = async ({ data }) => {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 30000)
  try {
    const response = await fetch(data.url, { signal: controller.signal, cache: 'force-cache' })
    if (!response.ok) throw new Error('โหลดแผนที่ไม่สำเร็จ HTTP ' + response.status)
    const bytes = await response.arrayBuffer()
    if (!bytes.byteLength) throw new Error('ไฟล์แผนที่ว่างเปล่า')
    let jsonText
    if (typeof DecompressionStream === 'function') {
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
      jsonText = await new Response(stream).text()
    } else {
      jsonText = new TextDecoder().decode(gunzipSync(new Uint8Array(bytes)))
    }
    const world = JSON.parse(jsonText)
    if (!world?.zones || !world?.tiles || !world?.models || !world?.meshes) {
      throw new Error('ข้อมูลแผนที่ไม่ครบหรือเวอร์ชันไม่ตรงกัน')
    }
    self.postMessage({ ok: true, world })
  } catch (error) {
    self.postMessage({
      ok: false,
      error: error?.name === 'AbortError'
        ? 'โหลดแผนที่เกิน 30 วินาที กรุณาตรวจสอบอินเทอร์เน็ต'
        : (error?.message || 'อ่านข้อมูลแผนที่ไม่สำเร็จ'),
    })
  } finally {
    clearTimeout(timeout)
  }
}
