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

// Mọi thông tin hiển thị trong MiniApp (tên xã, liên hệ, nội dung trang Dịch vụ, số liệu dân số...)
// đều nằm ở đây — MiniApp đọc trực tiếp từ backend nên sửa xong là có hiệu lực ngay, không phải
// build/deploy lại app. Kiểu trường: text (mặc định) | area (nhiều dòng) | lines (mỗi dòng 1 mục)
// | tags (cách nhau bằng dấu phẩy) | stats (mỗi dòng "giá trị | nhãn") | number.
const GROUPS = [
  {
    title: 'Thương hiệu & tên xã',
    hint: 'MiniApp ghép tên xã từ "Loại đơn vị" + "Tên xã" (VD: xã + Bến Hiên → "xã Bến Hiên").',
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
    path: 'contact.policeStation',
    fields: [
      { key: 'name', label: 'Tên' },
      { key: 'address', label: 'Địa chỉ' },
      { key: 'phone', label: 'Điện thoại trực ban' },
    ],
  },
  {
    title: 'Zalo OA',
    path: 'zaloOA',
    fields: [
      { key: 'id', label: 'ID Official Account' },
      { key: 'name', label: 'Tên OA' },
      { key: 'description', label: 'Mô tả ngắn', type: 'area' },
    ],
  },
  {
    title: 'Banner chuyển đổi số (Trang chủ)',
    path: 'digitalTransform',
    fields: [
      { key: 'title', label: 'Tiêu đề' },
      { key: 'tags', label: 'Các nhãn (cách nhau bằng dấu phẩy)', type: 'tags' },
    ],
  },
  {
    title: 'Trang Dịch vụ',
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
    path: 'privacy',
    fields: [
      { key: 'contactUnit', label: 'Đầu mối tiếp nhận yêu cầu về dữ liệu', placeholder: 'Phòng Văn hóa - Xã hội xã ...' },
      { key: 'email', label: 'Email đầu mối' },
      { key: 'phone', label: 'Điện thoại đầu mối (không bắt buộc)' },
      { key: 'updatedDate', label: 'Ngày cập nhật điều khoản', placeholder: '14/12/2026' },
    ],
  },
]

const DAN_SO_FIELDS = [
  { key: 'tongDanSo', label: 'Tổng dân số (người)' },
  { key: 'dienTichKm2', label: 'Diện tích (km²)' },
  { key: 'soThon', label: 'Số thôn' },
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
function toText(type, v) {
  if (v == null) return ''
  if (type === 'lines') return Array.isArray(v) ? v.join('\n') : ''
  if (type === 'tags') return Array.isArray(v) ? v.join(', ') : ''
  if (type === 'stats') return Array.isArray(v) ? v.map((s) => `${s.value} | ${s.label}`).join('\n') : ''
  return String(v)
}
// chuỗi trong ô nhập → giá trị lưu
function fromText(type, t) {
  if (type === 'lines') return t.split('\n').map((x) => x.trim()).filter(Boolean)
  if (type === 'tags') return t.split(',').map((x) => x.trim()).filter(Boolean)
  if (type === 'stats') {
    return t
      .split('\n')
      .map((line) => line.split('|').map((x) => x.trim()))
      .filter(([value, label]) => value && label)
      .map(([value, label]) => ({ value, label }))
  }
  return t
}

function Field({ field, value, onChange }) {
  const common = { value, onChange: (e) => onChange(e.target.value), placeholder: field.placeholder }
  const multi = field.type === 'area' || field.type === 'lines' || field.type === 'stats'
  return (
    <div className={`space-y-1 ${multi ? 'md:col-span-2' : ''}`}>
      <Label className="text-xs">{field.label}</Label>
      {multi ? <Textarea rows={field.type === 'area' ? 2 : 4} {...common} /> : <Input {...common} />}
    </div>
  )
}

export default function SiteContentPage() {
  const queryClient = useQueryClient()
  const [site, setSite] = useState(null)
  const [danSo, setDanSo] = useState(null)

  const siteQ = useQuery({ queryKey: ['site-info'], queryFn: () => api.get('/api/site-info').then((r) => r.data) })
  const danSoQ = useQuery({ queryKey: ['dan-so'], queryFn: () => api.get('/api/dan-so').then((r) => r.data) })

  useEffect(() => { if (siteQ.data) setSite(siteQ.data) }, [siteQ.data])
  useEffect(() => { if (danSoQ.data) setDanSo(danSoQ.data) }, [danSoQ.data])

  const save = useMutation({
    mutationFn: async () => {
      await api.put('/api/site-info', site)
      const payload = { ...danSo }
      for (const f of DAN_SO_FIELDS) {
        const raw = payload[f.key]
        payload[f.key] = raw === '' || raw == null ? null : Number(String(raw).replace(',', '.'))
      }
      await api.put('/api/dan-so', payload)
    },
    onSuccess: () => {
      toast.success('Đã lưu — MiniApp cập nhật ngay, không cần build lại')
      queryClient.invalidateQueries({ queryKey: ['site-info'] })
      queryClient.invalidateQueries({ queryKey: ['dan-so'] })
    },
    onError: (e) => toast.error(e.response?.data?.error || 'Lỗi lưu dữ liệu'),
  })

  if (!site || !danSo) {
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
        <Card key={g.path} className="p-4">
          <h2 className="font-semibold">{g.title}</h2>
          {g.hint && <p className="text-xs text-slate-500 mt-0.5">{g.hint}</p>}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
            {g.fields.map((f) => (
              <Field
                key={f.key}
                field={f}
                value={toText(f.type, getIn(site, `${g.path}.${f.key}`))}
                onChange={(t) => setSite((s) => setIn(s, `${g.path}.${f.key}`, fromText(f.type, t)))}
              />
            ))}
          </div>
        </Card>
      ))}
    </div>
  )
}
