import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Pencil, Trash2, Loader2, X, Home } from 'lucide-react'
import { api } from '@/lib/api'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'

// Danh sách thôn hiện ở trang "Thôn xóm" của MiniApp (đọc /api/public/thon-xom).
// Số thôn ở trang Dân số / Liên hệ tự đếm theo danh sách này (xem /dan-so trong
// Backend/src/routes/publicLookup.js) — thêm/xoá thôn ở đây là đủ.
const EMPTY_FORM = { ten: '', biThu: '', thonTruong: '', matTran: '', soHo: '', danSo: '', thuTu: '' }

const toNum = (v) => {
  const s = String(v ?? '').replace(/[.\s]/g, '').replace(',', '.')
  if (!s) return null
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}
const fmt = (n) => (n == null ? '—' : Number(n).toLocaleString('vi-VN'))

export default function ThonXomPage() {
  const queryClient = useQueryClient()
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)

  const { data, isLoading } = useQuery({
    queryKey: ['thon-xom'],
    queryFn: () => api.get('/api/thon-xom').then((r) => r.data),
  })
  const items = data?.items ?? []
  const tongHo = items.reduce((s, t) => s + (t.soHo || 0), 0)
  const tongDan = items.reduce((s, t) => s + (t.danSo || 0), 0)

  const saveMutation = useMutation({
    mutationFn: (payload) =>
      editingId ? api.put(`/api/thon-xom/${editingId}`, payload) : api.post('/api/thon-xom', payload),
    onSuccess: () => {
      toast.success(editingId ? 'Đã cập nhật thôn' : 'Đã thêm thôn')
      resetForm()
      queryClient.invalidateQueries({ queryKey: ['thon-xom'] })
    },
    onError: (e) => toast.error(e.response?.data?.error || 'Lỗi lưu dữ liệu'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id) => api.delete(`/api/thon-xom/${id}`),
    onSuccess: () => {
      toast.success('Đã xoá thôn')
      queryClient.invalidateQueries({ queryKey: ['thon-xom'] })
    },
    onError: (e) => toast.error(e.response?.data?.error || 'Lỗi xoá'),
  })

  function resetForm() {
    setShowForm(false)
    setEditingId(null)
    setForm(EMPTY_FORM)
  }

  function startEdit(t) {
    setEditingId(t._id)
    setForm({
      ten: t.ten || '', biThu: t.biThu || '', thonTruong: t.thonTruong || '', matTran: t.matTran || '',
      soHo: t.soHo ?? '', danSo: t.danSo ?? '', thuTu: t.thuTu ?? '',
    })
    setShowForm(true)
  }

  function handleSubmit(e) {
    e.preventDefault()
    if (!form.ten.trim()) {
      toast.error('Vui lòng nhập tên thôn')
      return
    }
    saveMutation.mutate({
      ten: form.ten.trim(),
      biThu: form.biThu.trim(),
      thonTruong: form.thonTruong.trim(),
      matTran: form.matTran.trim(),
      soHo: toNum(form.soHo),
      danSo: toNum(form.danSo),
      // Bỏ trống thứ tự khi thêm mới → xếp cuối danh sách.
      thuTu: toNum(form.thuTu) ?? (editingId ? 0 : items.length + 1),
    })
  }

  const field = (key, label, props = {}) => (
    <div className="space-y-1">
      <Label className="text-xs">{label}</Label>
      <Input value={form[key]} onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))} {...props} />
    </div>
  )

  return (
    <div className="space-y-4 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2"><Home className="h-6 w-6 text-primary" /> Thôn xóm</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {items.length} thôn · hiện ngay ở trang "Thôn xóm" của MiniApp; số thôn ở trang Dân số tự đếm theo danh sách này
          </p>
        </div>
        <Button size="sm" onClick={() => { resetForm(); setShowForm(true) }}>
          <Plus className="h-4 w-4 mr-1" /> Thêm thôn
        </Button>
      </div>

      {showForm && (
        <Card className="p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold">{editingId ? 'Sửa thôn' : 'Thêm thôn'}</h2>
            <Button variant="ghost" size="sm" className="h-7 w-7 p-0" onClick={resetForm}><X className="h-4 w-4" /></Button>
          </div>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {field('ten', 'Tên thôn *', { placeholder: 'VD: Thôn Mà Cooih', required: true })}
            {field('thuTu', 'Thứ tự hiển thị', { inputMode: 'numeric', placeholder: 'Bỏ trống = xếp cuối' })}
            {field('biThu', 'Bí thư chi bộ')}
            {field('thonTruong', 'Thôn trưởng')}
            {field('matTran', 'Trưởng ban công tác Mặt trận')}
            <div className="grid grid-cols-2 gap-3">
              {field('soHo', 'Số hộ', { inputMode: 'numeric' })}
              {field('danSo', 'Số dân (người)', { inputMode: 'numeric' })}
            </div>
            <div className="md:col-span-2 flex justify-end gap-2 pt-1">
              <Button type="button" variant="outline" size="sm" onClick={resetForm}>Huỷ</Button>
              <Button type="submit" size="sm" disabled={saveMutation.isPending}>
                {saveMutation.isPending && <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />}
                {editingId ? 'Lưu thay đổi' : 'Thêm'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card className="overflow-hidden">
        {isLoading ? (
          <div className="flex items-center justify-center h-40">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : items.length === 0 ? (
          <div className="flex items-center justify-center h-32 text-sm text-muted-foreground">Chưa có thôn nào</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b">
                <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider text-muted-foreground w-12">TT</th>
                <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider text-muted-foreground">Thôn</th>
                <th className="text-left px-4 py-3 font-semibold text-xs uppercase tracking-wider text-muted-foreground hidden md:table-cell">Bí thư / Thôn trưởng / Mặt trận</th>
                <th className="text-right px-4 py-3 font-semibold text-xs uppercase tracking-wider text-muted-foreground">Số hộ</th>
                <th className="text-right px-4 py-3 font-semibold text-xs uppercase tracking-wider text-muted-foreground">Số dân</th>
                <th className="w-20"></th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {items.map((t) => (
                <tr key={t._id} className="hover:bg-gray-50">
                  <td className="px-4 py-3 text-muted-foreground text-xs">{t.thuTu ?? '—'}</td>
                  <td className="px-4 py-3 font-medium">{t.ten}</td>
                  <td className="px-4 py-3 text-xs text-slate-500 hidden md:table-cell">
                    {[t.biThu, t.thonTruong, t.matTran].map((v) => v || '—').join(' / ')}
                  </td>
                  <td className="px-4 py-3 text-right">{fmt(t.soHo)}</td>
                  <td className="px-4 py-3 text-right">{fmt(t.danSo)}</td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1">
                      <Button variant="outline" size="sm" className="h-7 w-7 p-0" onClick={() => startEdit(t)}>
                        <Pencil className="h-3 w-3" />
                      </Button>
                      <Button
                        variant="outline" size="sm"
                        className="h-7 w-7 p-0 text-destructive hover:bg-destructive hover:text-white border-destructive/30"
                        onClick={() => { if (window.confirm(`Xác nhận xoá ${t.ten}?`)) deleteMutation.mutate(t._id) }}
                        disabled={deleteMutation.isPending}
                      >
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t bg-gray-50 text-xs text-muted-foreground">
                <td className="px-4 py-2" colSpan={2}>Tổng {items.length} thôn</td>
                <td className="hidden md:table-cell"></td>
                <td className="px-4 py-2 text-right">{tongHo ? fmt(tongHo) : '—'}</td>
                <td className="px-4 py-2 text-right">{tongDan ? fmt(tongDan) : '—'}</td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        )}
      </Card>
    </div>
  )
}
