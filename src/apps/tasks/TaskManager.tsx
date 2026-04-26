import React, { useState, useEffect } from 'react';
import { 
  Plus, 
  Edit2, 
  Trash2, 
  CheckCircle, 
  Clock, 
  AlertCircle, 
  User as UserIcon,
  Search,
  ChevronDown,
  X,
  ClipboardList
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '../../lib/utils';
import { SCMDCard } from '../common/interfaces/components/SCMDCard';
import { SCMDButton } from '../common/interfaces/components/SCMDButton';
import { SCMDInput } from '../common/interfaces/components/SCMDInput';

interface Task {
  id: string;
  title: string;
  description: string | null;
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED';
  priority: 'LOW' | 'MEDIUM' | 'HIGH';
  dueDate: string | null;
  assigneeId: string | null;
  createdAt: string;
}

export function TaskManager() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [staffList, setStaffList] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'IN_PROGRESS' | 'COMPLETED'>('ALL');
  
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    status: 'PENDING',
    priority: 'MEDIUM',
    dueDate: '',
    assigneeId: '',
  });

  useEffect(() => {
    fetchTasks();
    fetchStaff();
  }, []);

  const fetchStaff = async () => {
    try {
      const data = await apiFetch<any[]>('/api/tenant/staff');
      setStaffList(data);
    } catch (error) {
      console.error('Error fetching staff', error);
    }
  };

  const fetchTasks = async () => {
    setLoading(true);
    try {
      const data = await apiFetch<Task[]>('/api/tenant/tasks');
      setTasks(data);
    } catch (error) {
      console.error('Error fetching tasks', error);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenModal = (task?: Task) => {
    if (task) {
      const t = task as Task;
      setEditingTask(t);
      setFormData({
        title: t.title || '',
        description: t.description || '',
        status: t.status || 'PENDING',
        priority: t.priority || 'MEDIUM',
        dueDate: t.dueDate ? String(t.dueDate).split('T')[0] : '',
        assigneeId: t.assigneeId || '',
      });
    } else {
      setEditingTask(null);
      setFormData({
        title: '',
        description: '',
        status: 'PENDING',
        priority: 'MEDIUM',
        dueDate: '',
        assigneeId: '',
      });
    }
    setIsModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        ...formData,
        dueDate: formData.dueDate ? new Date(formData.dueDate).toISOString() : null
      };

      if (editingTask) {
        await apiFetch(`/api/tenant/tasks/${editingTask.id}`, { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        await apiFetch('/api/tenant/tasks', { method: 'POST', body: JSON.stringify(payload) });
      }
      setIsModalOpen(false);
      fetchTasks();
    } catch (error) {
      console.error('Error saving task', error);
    }
  };

  const handleDelete = async (id: string, title: string) => {
    if (confirm(`Bạn có chắc muốn xoá công việc "${title}"?`)) {
      try {
        await apiFetch(`/api/tenant/tasks/${id}`, { method: 'DELETE' });
        fetchTasks();
      } catch (error) {
        console.error('Error deleting task', error);
      }
    }
  };

  const filteredTasks = tasks.filter(t => {
    const matchesSearch = t.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                         (t.description?.toLowerCase().includes(searchQuery.toLowerCase()) ?? false);
    const matchesStatus = statusFilter === 'ALL' || t.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      {/* Header Section */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-6 bg-slate-900/50 p-8 rounded-[40px] border border-slate-800 backdrop-blur-md">
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-scmd-cyber/20 rounded-xl text-scmd-cyber">
              <ClipboardList size={24} />
            </div>
            <h1 className="text-3xl font-black text-white tracking-widest uppercase ">Trung tâm Giao việc</h1>
          </div>
          <p className="text-slate-500 font-medium max-w-md">Quản lý, phân công và giám sát tiến độ thực hiện nhiệm vụ an ninh của đội ngũ.</p>
        </div>
        <SCMDButton 
          onClick={() => handleOpenModal()} 
          variant="primary" 
          className="h-14 px-8 bg-scmd-cyber text-slate-950 font-black shadow-xl shadow-scmd-cyber/20 hover:scale-105"
        >
          <Plus size={20} className="stroke-[3]" /> TẠO NHIỆM VỤ MỚI
        </SCMDButton>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1 group">
          <Search className="absolute left-5 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-scmd-cyber transition-colors" size={20} />
          <input 
            type="text" 
            placeholder="Tìm kiếm theo tiêu đề hoặc nội dung..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-14 pl-14 pr-6 bg-slate-900 border border-slate-800 rounded-2xl text-white font-bold focus:outline-none focus:border-scmd-cyber/50 transition-all placeholder:text-slate-700"
          />
        </div>
        
        <div className="flex bg-slate-900 p-1 rounded-2xl border border-slate-800 min-w-fit">
          {(['ALL', 'PENDING', 'IN_PROGRESS', 'COMPLETED'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={cn(
                "px-6 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all whitespace-nowrap",
                statusFilter === s ? "bg-scmd-cyber text-slate-950 shadow-lg shadow-scmd-cyber/20" : "text-slate-500 hover:text-slate-300"
              )}
            >
              {s === 'ALL' ? 'Tất cả' : s === 'PENDING' ? 'Chờ' : s === 'IN_PROGRESS' ? 'Đang làm' : 'Xong'}
            </button>
          ))}
        </div>
      </div>

      {/* Task Grid */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-32 gap-4">
          <div className="w-10 h-10 border-4 border-scmd-cyber border-t-transparent rounded-full animate-spin" />
          <p className="text-slate-600 font-bold uppercase tracking-widest text-xs">Đang tải dữ liệu...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <AnimatePresence>
            {filteredTasks.map((task) => (
              <motion.div
                key={task.id}
                layout
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.3 }}
              >
                <SCMDCard 
                  className={cn(
                    "p-6 h-full flex flex-col border-2 transition-all duration-300 group",
                    task.status === 'COMPLETED' ? "border-emerald-500/10 bg-emerald-500/5 opacity-80" : "border-slate-800 hover:border-scmd-cyber/30 hover:shadow-2xl hover:shadow-scmd-cyber/5"
                  )}
                >
                  <div className="flex justify-between items-start mb-4">
                    <div className={cn(
                      "px-2 py-1 rounded text-[8px] font-black uppercase tracking-widest border",
                      task.priority === 'HIGH' ? "bg-red-500/10 text-red-500 border-red-500/20" :
                      task.priority === 'MEDIUM' ? "bg-amber-500/10 text-amber-500 border-amber-500/20" :
                      "bg-sky-500/10 text-sky-500 border-sky-500/20"
                    )}>
                      {task.priority} Priority
                    </div>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button onClick={() => handleOpenModal(task)} className="p-2 bg-slate-800 text-slate-400 hover:text-white rounded-lg transition-all">
                        <Edit2 size={14} />
                      </button>
                      <button onClick={() => handleDelete(task.id, task.title)} className="p-2 bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white rounded-lg transition-all">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  <h3 className={cn(
                    "text-xl font-black mb-2 tracking-tight transition-all",
                    task.status === 'COMPLETED' ? "text-slate-600 line-through" : "text-white group-hover:text-scmd-cyber"
                  )}>
                    {task.title}
                  </h3>
                  
                  {task.description && (
                    <p className="text-slate-500 text-sm font-medium line-clamp-3 mb-6 flex-1">
                      {task.description}
                    </p>
                  )}

                  <div className="space-y-4 pt-4 border-t border-slate-800">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 bg-slate-800 rounded-full flex items-center justify-center text-slate-500 border border-slate-700">
                          <UserIcon size={14} />
                        </div>
                        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest truncate max-w-[100px]">
                          {staffList.find(s => s.id === task.assigneeId)?.fullName || 'Chưa giao'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 text-scmd-cyber">
                        <Clock size={12} />
                        <span className="text-[10px] font-black tracking-widest uppercase">
                          {task.dueDate ? new Date(task.dueDate).toLocaleDateString('vi-VN') : '---'}
                        </span>
                      </div>
                    </div>

                    <div className={cn(
                      "w-full h-10 rounded-xl flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-[0.2em] transition-all border",
                      task.status === 'COMPLETED' 
                        ? "bg-emerald-500/20 text-emerald-500 border-emerald-500/20" 
                        : "bg-slate-800 text-slate-400 border-slate-700"
                    )}>
                      {task.status === 'COMPLETED' ? (
                        <><CheckCircle size={14} /> Hoàn tất</>
                      ) : task.status === 'IN_PROGRESS' ? (
                        <><Clock size={14} className="animate-pulse" /> Đang thực hiện</>
                      ) : (
                        <><AlertCircle size={14} /> Đang chờ</>
                      )}
                    </div>
                  </div>
                </SCMDCard>
              </motion.div>
            ))}
          </AnimatePresence>

          {filteredTasks.length === 0 && (
            <div className="col-span-full py-24 text-center space-y-6 bg-slate-900/20 rounded-[40px] border-2 border-dashed border-slate-800">
              <div className="w-20 h-20 bg-slate-900 rounded-[32px] flex items-center justify-center mx-auto text-slate-800">
                <ClipboardList size={40} />
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-black text-white  uppercase tracking-tighter">Không tìm thấy nhiệm vụ</h3>
                <p className="text-slate-500 font-medium max-w-sm mx-auto">
                  Hãy thử thay đổi từ khóa tìm kiếm hoặc bấm nút "TẠO NHIỆM VỤ MỚI" để bắt đầu.
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modal Tooltip-style Thêm/Sửa */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-6">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
              className="absolute inset-0 bg-slate-950/80 backdrop-blur-md"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-[40px] shadow-2xl overflow-hidden"
            >
              <div className="bg-slate-950 p-8 border-b border-slate-800 flex justify-between items-center">
                <h3 className="text-2xl font-black text-white tracking-widest uppercase ">
                  {editingTask ? 'Cập nhật nhiệm vụ' : 'Thiết lập nhiệm vụ mới'}
                </h3>
                <button 
                  onClick={() => setIsModalOpen(false)}
                  className="p-3 bg-slate-900 text-slate-500 hover:text-white rounded-2xl transition-all"
                >
                  <X size={24} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-10 space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-6 md:col-span-2">
                    <div className="space-y-3">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Tiêu đề nhiệm vụ</label>
                      <SCMDInput 
                        required 
                        value={formData.title} 
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setFormData({...formData, title: e.target.value})} 
                        placeholder="VD: Kiểm tra trạm điện khu B..."
                        className="h-14 font-black"
                      />
                    </div>
                    
                    <div className="space-y-3">
                      <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Mô tả chi tiết</label>
                      <textarea 
                        value={formData.description} 
                        onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setFormData({...formData, description: e.target.value})} 
                        className="w-full bg-slate-950 border border-slate-800 rounded-2xl p-6 text-slate-300 font-medium h-32 focus:outline-none focus:border-scmd-cyber/50 transition-all"
                        placeholder="Nội dung cụ thể cần thực hiện..."
                      />
                    </div>
                  </div>

                  <div className="space-y-3">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Độ ưu tiên</label>
                    <div className="relative">
                      <select 
                        value={formData.priority} 
                        onChange={e => setFormData({...formData, priority: e.target.value as any})}
                        className="w-full h-14 bg-slate-950 border border-slate-800 rounded-2xl px-6 text-white font-black uppercase tracking-widest appearance-none focus:outline-none focus:border-scmd-cyber/50 transition-all cursor-pointer"
                      >
                        <option value="LOW">Thấp (Low)</option>
                        <option value="MEDIUM">Trung bình (Medium)</option>
                        <option value="HIGH">Cao (High)</option>
                      </select>
                      <ChevronDown className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" size={16} />
                    </div>
                  </div>
                  
                  <div className="space-y-3">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Nhân viên phụ trách</label>
                    <div className="relative">
                      <select 
                        value={formData.assigneeId} 
                        onChange={e => setFormData({...formData, assigneeId: e.target.value})}
                        className="w-full h-14 bg-slate-950 border border-slate-800 rounded-2xl px-6 text-white font-black uppercase tracking-widest appearance-none focus:outline-none focus:border-scmd-cyber/50 transition-all cursor-pointer"
                      >
                        <option value="">-- Tự do (First-come) --</option>
                        {staffList.map(staff => (
                          <option key={staff.id} value={staff.id}>{staff.fullName} - {staff.role}</option>
                        ))}
                      </select>
                      <ChevronDown className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" size={16} />
                    </div>
                  </div>

                  <div className="space-y-3">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Thời hạn hoàn tất</label>
                    <input 
                      type="date"
                      value={formData.dueDate} 
                      onChange={e => setFormData({...formData, dueDate: e.target.value})} 
                      className="w-full h-14 bg-slate-950 border border-slate-800 rounded-2xl px-6 text-white font-black focus:outline-none focus:border-scmd-cyber/50 transition-all"
                    />
                  </div>

                  <div className="space-y-3">
                    <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Trạng thái hiện tại</label>
                    <div className="relative">
                      <select 
                        value={formData.status} 
                        onChange={e => setFormData({...formData, status: e.target.value as any})}
                        className="w-full h-14 bg-slate-950 border border-slate-800 rounded-2xl px-6 text-emerald-400 font-black uppercase tracking-widest appearance-none focus:outline-none focus:border-scmd-cyber/50 transition-all cursor-pointer"
                      >
                        <option value="PENDING">Đang chờ</option>
                        <option value="IN_PROGRESS">Đang làm</option>
                        <option value="COMPLETED">Hoàn tất</option>
                      </select>
                      <ChevronDown className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" size={16} />
                    </div>
                  </div>
                </div>

                <div className="pt-8 border-t border-slate-800 flex gap-4">
                  <button 
                    type="button" 
                    onClick={() => setIsModalOpen(false)} 
                    className="flex-1 h-14 bg-slate-800 text-slate-300 font-black rounded-2xl hover:bg-slate-700 transition-all uppercase tracking-widest text-xs"
                  >
                    Hủy bỏ
                  </button>
                  <SCMDButton 
                    type="submit" 
                    className="flex-[2] h-14 bg-scmd-cyber text-slate-950 font-black rounded-2xl shadow-xl shadow-scmd-cyber/20 hover:scale-[1.02] active:scale-95 transition-all text-xs tracking-[0.2em]"
                  >
                    {editingTask ? 'XÁC NHẬN CẬP NHẬT' : 'PHÁT HÀNH NHIỆM VỤ'}
                  </SCMDButton>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
