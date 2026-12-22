import { useEffect, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2, Save, SlidersHorizontal } from 'lucide-react'
import { api } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { toast } from 'sonner'
import HeroPhotosCard from '@/components/HeroPhotosCard'

// Mọi thông tin hiển thị trong MiniApp (tên xã, liên hệ, nội dung trang Dịch vụ, số liệu dân số...)
// đều nằm ở đây — MiniApp đọc trực tiếp từ backend nên sửa xong là có hiệu lực ngay, không phải
// build/deploy lại app. Kiểu trường: text (mặc định) | area (nhiều dòng) | lines (mỗi dòng 1 mục)
// | tags (cách nhau bằng dấu phẩy) | stats (mỗi dòng "giá trị | nhãn") | records (mỗi dòng 1 mục,
// các cột cách nhau bằng "|", theo thứ tự `cols`) | number.
// doc: tài liệu lưu (site = /api/site-info, duLich = /api/du-lich, vanHoa = /api/van-hoa);
// path rỗng = trường nằm ngay gốc tài liệu.
const GROUPS = [
  {
    title: 'Thương hiệu & tên xã',
    hint: 'MiniApp ghép tên xã từ "Loại đơn vị" + "Tên xã" (VD: xã + Bến Hiên → "xã Bến Hiên").',
    doc: 'site',
    path: 'branding',
    fields: [
      { key: 'appName', label: 'Tên ứng dụng' },
      { key: 'shortName', label: 'Tên rút gọn' },
      { key: 'unitType', label: 'Loại đơn vị', placeholder: 'xã / phường / thị trấn' },
      { key: 'communeName', label: 'Tên xã', placeholder: 'Bến Hiên' },
      { key: 'province', label: 'Tỉnh/Thành phố', placeholder: 'Thành phố Đà Nẵng' },
      { key: 'provinceShort', label: 'Tên ngắn của tỉnh/thành', placeholder: 'Đà Nẵng' },
      { key: 'badge', label: 'Nhãn dưới tên xã', placeholder: 'Chính quyền số' },
      { key: 'mapUrl', label: 'Link bản đồ số của xã', placeholder: 'https://bando.danang.gov.vn/?ward=...' },
      { key: 'logoUrl', label: 'Link logo (để trống = dùng logo có sẵn)', placeholder: 'https://...' },
    ],
  },
  {
    title: 'Thông tin liên hệ UBND',
    doc: 'site',
    path: 'contact',
    fields: [
      { key: 'officeName', label: 'Tên cơ quan', placeholder: 'UBND xã ...' },
      { key: 'address', label: 'Địa chỉ trụ sở' },
      { key: 'phone', label: 'Số điện thoại' },
      { key: 'hotline', label: 'Hotline (số hiện ở nút "Gọi ngay")' },
      { key: 'hotline2', label: 'Hotline phụ' },
      { key: 'email', label: 'Email' },
      { key: 'website', label: 'Website (không có https://)', placeholder: 'benhien.danang.gov.vn' },
      { key: 'workHours', label: 'Giờ làm việc', type: 'area', placeholder: 'Thứ 2 - Thứ 6 · 07:30-11:30, 13:30-17:00' },
    ],
  },
  {
    title: 'Công an xã',
    doc: 'site',
    path: 'contact.policeStation',
    fields: [
      { key: 'name', label: 'Tên' },
      { key: 'address', label: 'Địa chỉ' },
      { key: 'phone', label: 'Điện thoại trực ban' },
    ],
  },
  {
    title: 'Zalo OA',
    doc: 'site',
    path: 'zaloOA',
    fields: [
      { key: 'id', label: 'ID Official Account' },
      { key: 'name', label: 'Tên OA' },
      { key: 'description', label: 'Mô tả ngắn', type: 'area' },
    ],
  },
  {
    title: 'Banner chuyển đổi số (Trang chủ)',
    doc: 'site',
    path: 'digitalTransform',
    fields: [
      { key: 'title', label: 'Tiêu đề' },
      { key: 'tags', label: 'Các nhãn (cách nhau bằng dấu phẩy)', type: 'tags' },
    ],
  },
  {
    title: 'Trang Dịch vụ',
    doc: 'site',
    path: 'servicesGuide',
    fields: [
      { key: 'eyebrow', label: 'Dòng nhỏ trên tiêu đề' },
      { key: 'heading', label: 'Tiêu đề' },
      { key: 'stats', label: 'Hai ô số liệu (mỗi dòng: giá trị | nhãn)', type: 'stats', placeholder: '100% | Mức độ 4\n24/7 | Trực tuyến' },
      { key: 'steps', label: 'Các bước nộp hồ sơ (mỗi dòng 1 bước)', type: 'lines' },
    ],
  },
  {
    title: 'Điều khoản & quyền riêng tư',
    hint: 'Hiện ở trang /dieu-khoan-su-dung của API (Zalo bắt buộc khi duyệt bản phát hành). Tên app, tên cơ quan, địa chỉ, website lấy từ các mục trên.',
    doc: 'site',
    path: 'privacy',
    fields: [
      { key: 'contactUnit', label: 'Đầu mối tiếp nhận yêu cầu về dữ liệu', placeholder: 'Phòng Văn hóa - Xã hội xã ...' },
      { key: 'email', label: 'Email đầu mối' },
      { key: 'phone', label: 'Điện thoại đầu mối (không bắt buộc)' },
      { key: 'updatedDate', label: 'Ngày cập nhật điều khoản', placeholder: '14/12/2026' },
    ],
  },
  {
    title: 'Trang Du lịch',
    hint: 'Danh sách: mỗi dòng 1 mục, các cột cách nhau bằng dấu "|". Cột trống thì bỏ trống giữa hai dấu "|".',
    doc: 'duLich',
    path: '',
    fields: [
      { key: 'title', label: 'Tiêu đề trang' },
      { key: 'subtitle', label: 'Mô tả ngắn' },
      { key: 'diemNoiBat', label: 'Điểm nổi bật — Tên | Mô tả ngắn | Link ảnh | Biểu tượng (emoji) | Giới thiệu chi tiết | Link bài gốc', type: 'records', cols: ['title', 'subtitle', 'image', 'icon', 'desc', 'link'], placeholder: 'Tên điểm | Mô tả ngắn | https://... | 🏞️ | Giới thiệu khi bấm vào | https://...' },
      { key: 'diemThamQuan', label: 'Điểm tham quan — Tên | Giới thiệu | Địa chỉ | Link ảnh | Link bài gốc', type: 'records', cols: ['title', 'desc', 'address', 'image', 'link'] },
    ],
  },
  {
    title: 'Trang Văn hóa',
    hint: 'Danh sách: mỗi dòng 1 mục, các cột cách nhau bằng dấu "|".',
    doc: 'vanHoa',
    path: '',
    fields: [
      { key: 'title', label: 'Tiêu đề trang' },
      { key: 'subtitle', label: 'Mô tả ngắn' },
      { key: 'hoatDong', label: 'Hoạt động — Tên | Mô tả | Link ảnh | Biểu tượng | Link bài gốc', type: 'records', cols: ['title', 'desc', 'image', 'icon', 'link'] },
      { key: 'diSan', label: 'Di sản - Truyền thống — Tên | Mô tả ngắn | Link ảnh | Biểu tượng | Giới thiệu chi tiết | Địa chỉ | Link bài gốc', type: 'records', cols: ['title', 'subtitle', 'image', 'icon', 'desc', 'address', 'link'] },
      { key: 'diemNoiBat', label: 'Điểm văn hóa - tâm linh — Tên | Link ảnh | Biểu tượng | Giới thiệu chi tiết | Địa chỉ | Link bài gốc', type: 'records', cols: ['name', 'image', 'icon', 'desc', 'address', 'link'] },
      { key: 'tinTuc', label: 'Tin văn hóa — Tiêu đề | Tóm tắt | Nhãn | Ngày | Nguồn | Link bài | Link ảnh', type: 'records', cols: ['title', 'summary', 'tag', 'date', 'source', 'link', 'image'] },
    ],
  },
]

const DAN_SO_FIELDS = [
  { key: 'tongDanSo', label: 'Tổng dân số (người)' },
  { key: 'dienTichKm2', label: 'Diện tích (km²)' },
  { key: 'soThon', label: 'Số thôn (tự đếm theo trang Thôn xóm, chỉ dùng ô này khi danh sách thôn trống)' },
  { key: 'hoDan', label: 'Số hộ dân' },
]

const getIn = (obj, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj)
function setIn(obj, path, value) {
  const keys = path.split('.')
  const root = { ...obj }
  let cur = root
  keys.forEach((k, i) => {
    if (i === keys.length - 1) cur[k] = value
    else {
      cur[k] = { ...(cur[k] || {}) }
      cur = cur[k]
    }
  })
  return root
}

// giá trị lưu → chuỗi trong ô nhập
function toText(type, v, cols = []) {
  if (v == null) return ''
  if (type === 'lines') return Array.isArray(v) ? v.join('\n') : ''
  if (type === 'tags') return Array.isArray(v) ? v.join(', ') : ''
  if (type === 'stats') return Array.isArray(v) ? v.map((s) => `${s.value} | ${s.label}`).join('\n') : ''
  if (type === 'records') return Array.isArray(v) ? v.map((r) => cols.map((c) => r?.[c] ?? '').join(' | ').replace(/( \| )+$/, '')).join('\n') : ''
  return String(v)
}
// chuỗi trong ô nhập → giá trị lưu
function fromText(type, t, cols = []) {
  if (type === 'lines') return t.split('\n').map((x) => x.trim()).filter(Boolean)
  if (type === 'tags') return t.split(',').map((x) => x.trim()).filter(Boolean)
  if (type === 'stats') {
    return t
      .split('\n')
      .map((line) => line.split('|').map((x) => x.trim()))
      .filter(([value, label]) => value && label)
      .map(([value, label]) => ({ value, label }))
  }
  if (type === 'records') {
    return t
      .split('\n')
      .map((line) => line.split('|').map((x) => x.trim()))
      .filter((parts) => parts[0])
      .map((parts, i) => ({ id: String(i + 1), ...Object.fromEntries(cols.map((c, j) => [c, parts[j] || ''])) }))
  }
  return t
}

function Field({ field, value, onChange }) {
  const common = { value, onChange: (e) => onChange(e.target.value), placeholder: field.placeholder }
  const multi = ['area', 'lines', 'stats', 'records'].includes(field.type)
  return (
    <div className={`space-y-1 ${multi ? 'md:col-span-2' : ''}`}>
      <Label className="text-xs">{field.label}</Label>
      {multi ? <Textarea rows={field.type === 'area' ? 2 : field.type === 'records' ? 5 : 4} {...common} /> : <Input {...common} />}
    </div>
  )
}

const DOCS = {
  site: { url: '/api/site-info', key: 'site-info' },
  duLich: { url: '/api/du-lich', key: 'du-lich' },
  vanHoa: { url: '/api/van-hoa', key: 'van-hoa' },
}
const fullPath = (g, f) => (g.path ? `${g.path}.${f.key}` : f.key)

export default function SiteContentPage() {
  const queryClient = useQueryClient()
  const [docs, setDocs] = useState({})
  const [danSo, setDanSo] = useState(null)
  // Chữ đang gõ trong từng ô (theo "doc:path"). Giữ nguyên văn bản người dùng gõ — chỉ
  // chuyển sang dữ liệu khi lưu, để Enter xuống dòng ở ô "mỗi dòng 1 mục" không bị nuốt.
  const [drafts, setDrafts] = useState({})

  const qSite = useQuery({ queryKey: ['site-info'], queryFn: () => api.get(DOCS.site.url).then((r) => r.data) })
  const qDuLich = useQuery({ queryKey: ['du-lich'], queryFn: () => api.get(DOCS.duLich.url).then((r) => r.data) })
  const qVanHoa = useQuery({ queryKey: ['van-hoa'], queryFn: () => api.get(DOCS.vanHoa.url).then((r) => r.data) })
  const danSoQ = useQuery({ queryKey: ['dan-so'], queryFn: () => api.get('/api/dan-so').then((r) => r.data) })

  useEffect(() => {
    if (qSite.data && qDuLich.data && qVanHoa.data) {
      setDocs({ site: qSite.data, duLich: qDuLich.data, vanHoa: qVanHoa.data })
      setDrafts({})
    }
  }, [qSite.data, qDuLich.data, qVanHoa.data])
  useEffect(() => { if (danSoQ.data) setDanSo(danSoQ.data) }, [danSoQ.data])

  // Áp các ô đang gõ vào tài liệu trước khi gửi.
  function buildDocs() {
    let next = { ...docs }
    for (const g of GROUPS) {
      for (const f of g.fields) {
        const dk = `${g.doc}:${fullPath(g, f)}`
        if (dk in drafts) next = { ...next, [g.doc]: setIn(next[g.doc] || {}, fullPath(g, f), fromText(f.type, drafts[dk], f.cols)) }
      }
    }
    return next
  }

  const save = useMutation({
    mutationFn: async () => {
      const next = buildDocs()
      await Promise.all(Object.entries(DOCS).map(([k, d]) => api.put(d.url, next[k] || {})))
      const payload = { ...danSo }
      for (const f of DAN_SO_FIELDS) {
        const raw = payload[f.key]
        payload[f.key] = raw === '' || raw == null ? null : Number(String(raw).replace(',', '.'))
      }
      await api.put('/api/dan-so', payload)
    },
    onSuccess: () => {
      toast.success('Đã lưu — MiniApp cập nhật ngay, không cần build lại')
      for (const d of Object.values(DOCS)) queryClient.invalidateQueries({ queryKey: [d.key] })
      queryClient.invalidateQueries({ queryKey: ['dan-so'] })
      queryClient.invalidateQueries({ queryKey: ['public-site-info'] })
    },
    onError: (e) => toast.error(e.response?.data?.error || 'Lỗi lưu dữ liệu'),
  })

  if (!docs.site || !danSo) {
    return <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-slate-400" /></div>
  }

  return (
    <div className="space-y-4 max-w-4xl">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h1 className="text-xl font-bold flex items-center gap-2">
          <SlidersHorizontal className="h-5 w-5" /> Nội dung MiniApp
        </h1>
        <Button onClick={() => save.mutate()} disabled={save.isPending}>
          {save.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Save className="h-4 w-4 mr-2" />}
          Lưu thay đổi
        </Button>
      </div>
      <p className="text-sm text-slate-500">
        Mọi thông tin hiển thị trong MiniApp được quản lý tại đây. Sau khi lưu, người dân thấy ngay
        nội dung mới — không cần cập nhật hay gửi duyệt lại ứng dụng.
      </p>

      <HeroPhotosCard />

      <Card className="p-4">
        <h2 className="font-semibold mb-1">Số liệu dân số - diện tích</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-2">
          {DAN_SO_FIELDS.map((f) => (
            <Field
              key={f.key}
              field={f}
              value={danSo[f.key] ?? ''}
              onChange={(v) => setDanSo((d) => ({ ...d, [f.key]: v }))}
            />
          ))}
        </div>
      </Card>

      {GROUPS.map((g) => (
        <Card key={`${g.doc}:${g.path}`} className="p-4">
          <h2 className="font-semibold">{g.title}</h2>
          {g.hint && <p className="text-xs text-slate-500 mt-0.5">{g.hint}</p>}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
            {g.fields.map((f) => {
              const dk = `${g.doc}:${fullPath(g, f)}`
              return (
                <Field
                  key={f.key}
                  field={f}
                  value={dk in drafts ? drafts[dk] : toText(f.type, getIn(docs[g.doc] || {}, fullPath(g, f)), f.cols)}
                  onChange={(t) => setDrafts((d) => ({ ...d, [dk]: t }))}
                />
              )
            })}
          </div>
        </Card>
      ))}
    </div>
  )
}
