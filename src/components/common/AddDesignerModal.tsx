import { useState } from 'react';
import { useTaskContext } from '../../context/TaskContext';
import { Modal } from './Modal';
import toast from 'react-hot-toast';

export const AddDesignerModal = () => {
    const { isAddDesignerOpen, setAddDesignerOpen, addDesigner, isAdmin } = useTaskContext();
    const [name, setName] = useState('');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!isAdmin) { toast.error('Only admins can add designers.'); return; }
        if (name.trim()) {
            await addDesigner(name);
            setName('');
            setAddDesignerOpen(false);
        }
    };

    return (
        <Modal
            isOpen={isAddDesignerOpen}
            onClose={() => setAddDesignerOpen(false)}
            title="Add New Member"
        >
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                <div>
                    <label className="block text-[10px] font-bold text-text-muted dark:text-text-muted-dark uppercase tracking-widest mb-2 px-1">Designer Name</label>
                    <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Alex"
                        autoFocus
                        className="w-full bg-gray-50 dark:bg-slate-800/50 border border-border-light dark:border-border-dark rounded-xl px-4 py-3 text-text-main dark:text-text-main-dark font-bold placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:border-primary transition-all shadow-inner"
                    />
                </div>
                <div className="flex justify-end gap-3 mt-4">
                    <button
                        type="button"
                        onClick={() => setAddDesignerOpen(false)}
                        className="px-6 py-2.5 text-xs font-bold uppercase tracking-widest text-text-muted dark:text-text-muted-dark hover:text-text-main dark:hover:text-text-main-dark transition-colors"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={!name.trim()}
                        className="px-6 py-2.5 text-xs font-bold uppercase tracking-widest bg-primary text-slate-900 rounded-xl disabled:opacity-50"
                    >
                        Add designer
                    </button>
                </div>
            </form>
        </Modal>
    );
};
