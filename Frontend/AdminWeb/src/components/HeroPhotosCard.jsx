import { useRef, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ImagePlus, Loader2, RefreshCw, RotateCcw, Trash2 } from 'lucide-react'
import { api } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { toast } from 'sonner'

// Ảnh banner Trang chủ MiniApp. Mỗi thao tác (thêm vào vị trí, thay ảnh, đổi vị trí,
// xoá) LƯU NGAY (PUT /api/site-info/hero-photos) — MiniApp hiển thị theo đúng thứ tự
// này khi người dân mở lại Trang chủ, không cần nút Lưu riêng.
const API_BASE = import.meta.env.VITE_API_URL || ''
const src = (u) => (/^https?:\/\//i.test(u) ? u : `${API_BASE}${u}`)
const MAX_W = 1600
const ACCEPT = 'image/jpeg,image/png,image/webp'

// Thu nhỏ ảnh ngay trên trình duyệt (tối đa 1600px ngang, JPEG) cho MiniApp tải nhanh.
async function shrink(file) {
  try {
    const url = URL.createObjectURL(file)
    const img = await new Promise((resolve, reject) => {
      const i = new Image()
      i.onload = () => resolve(i)
      i.onerror = reject
      i.src = url
    })
    URL.revokeObjectURL(url)
    const scale = Math.min(1, MAX_W / img.naturalWidth)
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.naturalWidth * scale)
    canvas.height = Math.round(img.naturalHeight * scale)
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85))
    if (blob && (blob.size < file.size || file.type !== 'image/jpeg')) {
      return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' })
    }
  } catch {
    /* không đọc được bằng canvas — gửi file gốc, Backend tự kiểm tra */
  }
  return file
}

async function uploadOne(file) {
  const fd = new FormData()
  fd.append('image', await shrink(file))
  const { data } = await api.post('/api/site-info/hero-photos/upload', fd)
  return data.url
}

export default function HeroPhotosCard() {
  const queryClient = useQueryClient()
  const addRef = useRef(null)
  const replaceRef = useRef(null)
  const replaceIdx = useRef(-1)
  const q = useQuery({ queryKey: ['hero-photos'], queryFn: () => api.get('/api/site-info/hero-photos').then((r) => r.data) })
  const [addPos, setAddPos] = useState(null) // null = cuối danh sách
  const [busy, setBusy] = useState('')

  const photos = q.data?.photos || []
  const max = q.data?.max || 12

  const save = useMutation({
    mutationFn: (list) => api.put('/api/site-info/hero-photos', { photos: list }).then((r) => r.data),
    onSuccess: (data) => queryClient.setQueryData(['hero-photos'], data),
  })

  // Chạy 1 thao tác: tính danh sách mới từ danh sách đang lưu rồi lưu ngay.
  async function run(label, makeList, okMsg) {
    setBusy(label)
    try {
      const list = await makeList(photos)
      if (!list) return
      await save.mutateAsync(list)
      toast.success(`${okMsg} — MiniApp hiển thị ngay khi người dân mở lại Trang chủ`)
    } catch (e) {
      toast.error(e.response?.data?.error || e.message || 'Có lỗi, vui lòng thử lại')
    } finally {
      setBusy('')
    }
  }

  function onAdd(e) {
    const files = Array.from(e.target.files || [])
    e.target.value = ''
    if (!files.length) return
    const room = max - photos.length
    if (room <= 0) return toast.error(`Tối đa ${max} ảnh — xoá bớt ảnh trước khi thêm`)
    if (files.length > room) toast.warning(`Chỉ thêm ${room} ảnh đầu tiên (tối đa ${max} ảnh)`)
    const pos = addPos == null ? photos.length : Math.min(addPos, photos.length)
    run('add', async (cur) => {
      const urls = []
      for (const f of files.slice(0, room)) {
        try {
          urls.push(await uploadOne(f))
        } catch (err) {
          toast.error(`${f.name}: ${err.response?.data?.error || 'tải lên thất bại'}`)
        }
      }
      if (!urls.length) return null
      const next = [...cur]
      next.splice(pos, 0, ...urls)
      return next
    }, `Đã thêm ${files.length > 1 ? `${Math.min(files.length, room)} ảnh` : 'ảnh'} vào vị trí ${pos + 1}`)
  }

  function onReplace(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    const i = replaceIdx.current
    if (!file || i < 0) return
    run(`replace-${i}`, async (cur) => {
      const url = await uploadOne(file)
      const next = [...cur]
      next[i] = url
      return next
    }, `Đã thay ảnh ở vị trí ${i + 1}`)
  }

  const moveTo = (i, to) => run(`move-${i}`, (cur) => {
    const next = [...cur]
    const [it] = next.splice(i, 1)
    next.splice(to, 0, it)
    return next
  }, `Đã chuyển ảnh từ vị trí ${i + 1} sang vị trí ${to + 1}`)

  const remove = (i) => {
    if (photos.length <= 1) return toast.error('Banner cần ít nhất 1 ảnh — thêm ảnh khác trước khi xoá ảnh này')
    if (!window.confirm(`Xoá ảnh ở vị trí ${i + 1} khỏi banner?`)) return
    run(`remove-${i}`, (cur) => cur.filter((_, k) => k !== i), `Đã xoá ảnh ở vị trí ${i + 1}`)
  }

  if (q.isLoading) {
    return <Card className="p-4"><Loader2 className="h-5 w-5 animate-spin text-slate-400" /></Card>
  }

  const locked = Boolean(busy)
  const positions = Array.from({ length: photos.length + 1 }, (_, k) => k)

  return (
    <Card className="p-4">
      <input ref={addRef} type="file" accept={ACCEPT} multiple hidden onChange={onAdd} />
      <input ref={replaceRef} type="file" accept={ACCEPT} hidden onChange={onReplace} />

      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="font-semibold">Ảnh banner Trang chủ ({photos.length}/{max} ảnh)</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            MiniApp hiển thị lần lượt theo số thứ tự, mỗi ảnh 5 giây. Mọi thay đổi được lưu ngay.
            Nên dùng ảnh ngang tỉ lệ 16:9; ảnh được tự thu nhỏ trước khi tải lên.
            {q.data?.isDefault && ' Đang dùng bộ ảnh mặc định.'}
          </p>
        </div>
        {!q.data?.isDefault && (
          <Button
            size="sm"
            variant="ghost"
            disabled={locked}
            onClick={() => window.confirm('Bỏ danh sách hiện tại và dùng lại bộ ảnh mặc định?') &&
              run('reset', () => [], 'Đã chuyển về bộ ảnh mặc định')}
          >
            <RotateCcw className="h-4 w-4 mr-1" /> Dùng bộ ảnh mặc định
          </Button>
        )}
      </div>

      <div className="flex items-center gap-2 flex-wrap mt-3 rounded-lg bg-slate-50 border border-slate-200 p-3">
        <span className="text-sm font-medium">Thêm ảnh vào vị trí</span>
        <select
          className="h-9 rounded-md border border-slate-300 bg-white px-2 text-sm"
          value={addPos == null ? photos.length : Math.min(addPos, photos.length)}
          onChange={(e) => setAddPos(Number(e.target.value))}
          disabled={locked}
        >
          {positions.map((k) => (
            <option key={k} value={k}>
              {k + 1}{k === 0 ? ' (hiện đầu tiên)' : k === photos.length ? ' (cuối cùng)' : ''}
            </option>
          ))}
        </select>
        <Button onClick={() => addRef.current?.click()} disabled={locked || photos.length >= max}>
          {busy === 'add' ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <ImagePlus className="h-4 w-4 mr-2" />}
          {busy === 'add' ? 'Đang tải ảnh lên...' : 'Chọn ảnh từ máy'}
        </Button>
        <span className="text-xs text-slate-500">Chọn nhiều ảnh thì xếp liền nhau bắt đầu từ vị trí đã chọn.</span>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-3">
        {photos.map((u, i) => (
          <div key={`${u}-${i}`} className="rounded-xl border border-slate-200 overflow-hidden bg-white">
            <div className="relative aspect-video bg-slate-200">
              <img src={src(u)} alt={`Ảnh banner vị trí ${i + 1}`} className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
              <span className="absolute left-2 top-2 rounded-full bg-black/65 text-white text-xs font-semibold px-2 py-0.5">
                Vị trí {i + 1}{i === 0 ? ' · hiện đầu tiên' : ''}
              </span>
              {busy.endsWith(`-${i}`) && (
                <div className="absolute inset-0 flex items-center justify-center bg-white/60">
                  <Loader2 className="h-6 w-6 animate-spin text-slate-600" />
                </div>
              )}
            </div>
            <div className="flex items-center justify-between gap-1 px-2 py-1.5">
              <label className="flex items-center gap-1 text-xs text-slate-600">
                Vị trí
                <select
                  className="h-8 rounded-md border border-slate-300 bg-white px-1 text-xs"
                  value={i}
                  disabled={locked}
                  onChange={(e) => moveTo(i, Number(e.target.value))}
                  title="Đổi vị trí hiển thị"
                >
                  {photos.map((_, k) => <option key={k} value={k}>{k + 1}</option>)}
                </select>
              </label>
              <div className="flex gap-1">
                <Button
                  size="sm"
                  variant="ghost"
                  title="Thay bằng ảnh khác"
                  disabled={locked}
                  onClick={() => { replaceIdx.current = i; replaceRef.current?.click() }}
                >
                  <RefreshCw className="h-4 w-4 mr-1" /> Thay
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  title="Xoá ảnh"
                  className="text-red-600 hover:text-red-700"
                  disabled={locked}
                  onClick={() => remove(i)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </Card>
  )
}
