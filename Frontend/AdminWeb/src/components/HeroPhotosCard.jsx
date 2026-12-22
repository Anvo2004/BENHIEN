import { useEffect, useRef, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, ImagePlus, Loader2, RotateCcw, Save, Trash2, Undo2 } from 'lucide-react'
import { api } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { toast } from 'sonner'

// Ảnh banner Trang chủ MiniApp: tải ảnh từ máy lên, sắp thứ tự, xoá. Lưu riêng
// (PUT /api/site-info/hero-photos), không đi chung nút "Lưu thay đổi" của trang.
const API_BASE = import.meta.env.VITE_API_URL || ''
const src = (u) => (/^https?:\/\//i.test(u) ? u : `${API_BASE}${u}`)
const MAX_W = 1600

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

export default function HeroPhotosCard() {
  const queryClient = useQueryClient()
  const fileRef = useRef(null)
  const q = useQuery({ queryKey: ['hero-photos'], queryFn: () => api.get('/api/site-info/hero-photos').then((r) => r.data) })
  const [list, setList] = useState(null)
  const [uploading, setUploading] = useState(0)

  useEffect(() => { if (q.data) setList(q.data.photos) }, [q.data])

  const saved = q.data?.photos || []
  const dirty = list && JSON.stringify(list) !== JSON.stringify(saved)
  const max = q.data?.max || 12

  const save = useMutation({
    mutationFn: (photos) => api.put('/api/site-info/hero-photos', { photos }).then((r) => r.data),
    onSuccess: (data) => {
      queryClient.setQueryData(['hero-photos'], data)
      setList(data.photos)
      toast.success('Đã lưu ảnh banner — MiniApp hiển thị ngay khi người dân mở lại Trang chủ')
    },
    onError: (e) => toast.error(e.response?.data?.error || 'Lỗi lưu ảnh banner'),
  })

  async function onPick(e) {
    const files = Array.from(e.target.files || [])
    e.target.value = ''
    if (!files.length) return
    const room = max - (list?.length || 0)
    if (room <= 0) return toast.error(`Tối đa ${max} ảnh — xoá bớt ảnh trước khi thêm`)
    if (files.length > room) toast.warning(`Chỉ thêm ${room} ảnh đầu tiên (tối đa ${max} ảnh)`)
    for (const f of files.slice(0, room)) {
      setUploading((n) => n + 1)
      try {
        const fd = new FormData()
        fd.append('image', await shrink(f))
        const { data } = await api.post('/api/site-info/hero-photos/upload', fd)
        setList((l) => [...(l || []), data.url])
      } catch (err) {
        toast.error(`${f.name}: ${err.response?.data?.error || 'tải lên thất bại'}`)
      } finally {
        setUploading((n) => n - 1)
      }
    }
  }

  const move = (i, d) => setList((l) => {
    const n = [...l]
    const j = i + d
    if (j < 0 || j >= n.length) return l
    ;[n[i], n[j]] = [n[j], n[i]]
    return n
  })
  const remove = (i) => setList((l) => l.filter((_, k) => k !== i))

  if (!list) {
    return <Card className="p-4"><Loader2 className="h-5 w-5 animate-spin text-slate-400" /></Card>
  }

  return (
    <Card className="p-4">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h2 className="font-semibold">Ảnh banner Trang chủ</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Ảnh tự chuyển mỗi 5 giây theo thứ tự dưới đây (ảnh số 1 hiện đầu tiên). Nên dùng ảnh ngang
            tỉ lệ 16:9; ảnh được tự thu nhỏ trước khi tải lên. Tối đa {max} ảnh.
            {q.data?.isDefault && !dirty && ' Đang dùng bộ ảnh mặc định.'}
          </p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={onPick} />
          <Button variant="outline" onClick={() => fileRef.current?.click()} disabled={uploading > 0 || list.length >= max}>
            {uploading > 0 ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <ImagePlus className="h-4 w-4 mr-2" />}
            {uploading > 0 ? `Đang tải ${uploading} ảnh...` : 'Thêm ảnh từ máy'}
          </Button>
          <Button onClick={() => save.mutate(list)} disabled={!dirty || !list.length || uploading > 0 || save.isPending}>
            {save.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
            Lưu ảnh banner
          </Button>
        </div>
      </div>

      {list.length === 0 ? (
        <p className="text-sm text-amber-700 bg-amber-50 rounded-lg p-3 mt-3">
          Chưa có ảnh nào. Thêm ít nhất 1 ảnh, hoặc bấm “Dùng bộ ảnh mặc định”.
        </p>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-3">
          {list.map((u, i) => (
            <div key={u} className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50">
              <div className="relative aspect-video bg-slate-200">
                <img src={src(u)} alt={`Ảnh banner ${i + 1}`} className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
                <span className="absolute left-2 top-2 rounded-full bg-black/60 text-white text-xs font-semibold px-2 py-0.5">
                  {i === 0 ? '1 · Ảnh đầu' : i + 1}
                </span>
              </div>
              <div className="flex items-center justify-between px-2 py-1.5">
                <div className="flex gap-1">
                  <Button size="sm" variant="ghost" title="Lên trước" onClick={() => move(i, -1)} disabled={i === 0}>
                    <ArrowLeft className="h-4 w-4" />
                  </Button>
                  <Button size="sm" variant="ghost" title="Ra sau" onClick={() => move(i, 1)} disabled={i === list.length - 1}>
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </div>
                <Button size="sm" variant="ghost" title="Xoá ảnh" className="text-red-600 hover:text-red-700" onClick={() => remove(i)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-2 flex-wrap mt-3">
        {dirty && (
          <Button size="sm" variant="ghost" onClick={() => setList(saved)}>
            <Undo2 className="h-4 w-4 mr-1" /> Huỷ thay đổi
          </Button>
        )}
        {!q.data?.isDefault && (
          <Button
            size="sm"
            variant="ghost"
            disabled={save.isPending}
            onClick={() => window.confirm('Bỏ danh sách hiện tại và dùng lại bộ ảnh mặc định?') && save.mutate([])}
          >
            <RotateCcw className="h-4 w-4 mr-1" /> Dùng bộ ảnh mặc định
          </Button>
        )}
        {dirty && <span className="text-xs text-amber-700 self-center">Có thay đổi chưa lưu</span>}
      </div>
    </Card>
  )
}
