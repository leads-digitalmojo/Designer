import React, { useState } from 'react';
import { useTaskContext } from '../context/TaskContext';
import { Header } from '../components/layout/Header';
import { motion } from 'framer-motion';

export const Categories = () => {
    const {
        brands, addBrand, deleteBrand, updateBrand,
        creativeTypes, addCreativeType, deleteCreativeType,
        scopes, addScope, deleteScope,
    } = useTaskContext();

    const { role } = useTaskContext();
    const isManager = role === 'Manager';

    const [newBrand, setNewBrand] = useState('');
    const [editingBrand, setEditingBrand] = useState<string | null>(null);
    const [editName, setEditName] = useState('');
    const startEdit = (id: string, name: string) => { setEditingBrand(id); setEditName(name); };
    const saveEdit = async () => {
        if (editingBrand && editName.trim()) await updateBrand(editingBrand, editName);
        setEditingBrand(null);
    };
    const [newType, setNewType] = useState('');
    const [newScope, setNewScope] = useState('');

    const handleAddBrand = (e: React.FormEvent) => {
        e.preventDefault();
        if (newBrand.trim() && isManager) {
            addBrand(newBrand.trim());
            setNewBrand('');
        }
    };

    const handleAddType = (e: React.FormEvent) => {
        e.preventDefault();
        if (newType.trim() && isManager) {
            addCreativeType(newType.trim());
            setNewType('');
        }
    };

    const handleAddScope = (e: React.FormEvent) => {
        e.preventDefault();
        if (newScope.trim() && isManager) {
            addScope(newScope.trim());
            setNewScope('');
        }
    };

    return (
        <div className="flex flex-col h-screen bg-background-light dark:bg-background-dark text-text-main font-display overflow-hidden">
            <Header />

            <main className="flex-1 overflow-y-auto p-6 md:p-8">
                <div className="max-w-6xl mx-auto space-y-12">
                    <header className="flex flex-col gap-2">
                        <h1 className="text-4xl font-bold tracking-tight text-text-main dark:text-text-main-dark">
                            {isManager ? 'Configuration Management' : 'System Categories'}
                        </h1>
                        <p className="text-lg font-semibold text-text-muted dark:text-text-muted-dark opacity-80">
                            {isManager ? 'Manage brands, creative types, and scopes.' : 'View available brands and project categories.'}
                        </p>
                    </header>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                        {/* Brands Section */}
                        <motion.section
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="bg-surface-light dark:bg-surface-dark border border-border-light dark:border-border-dark rounded-3xl p-8 shadow-sm flex flex-col gap-6 transition-colors"
                        >
                            <div className="flex items-center gap-3">
                                <span className="material-symbols-outlined text-primary-dark dark:text-primary p-2 bg-primary/10 rounded-xl font-bold">sell</span>
                                <h2 className="text-2xl font-bold dark:text-text-main-dark">Brands</h2>
                            </div>

                            {isManager && (
                                <form onSubmit={handleAddBrand} className="flex gap-2">
                                    <input
                                        type="text"
                                        value={newBrand}
                                        onChange={(e) => setNewBrand(e.target.value)}
                                        placeholder="Add new brand..."
                                        className="flex-1 bg-gray-50 dark:bg-slate-800/50 border border-border-light dark:border-border-dark rounded-xl px-4 py-3 text-text-main dark:text-text-main-dark font-semibold focus:outline-none focus:border-primary transition-all shadow-inner"
                                    />
                                    <button
                                        type="submit"
                                        disabled={!newBrand.trim()}
                                        className="bg-primary hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed text-slate-900 px-6 py-2.5 rounded-xl font-bold transition-all shadow-lg shadow-primary/20 flex items-center justify-center uppercase tracking-widest text-xs"
                                    >
                                        <span className="material-symbols-outlined text-[20px]">add</span>
                                    </button>
                                </form>
                            )}

                            <div className="flex flex-col gap-2">
                                {brands.length === 0 ? (
                                    <div className="text-center py-10 text-text-muted opacity-50 flex flex-col items-center gap-2">
                                        <span className="material-symbols-outlined text-4xl">inventory_2</span>
                                        <p className="text-sm">No brands added yet</p>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 gap-2 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                                        {brands.map((brand) => (
                                            <motion.div
                                                layout
                                                key={brand.id}
                                                className="group flex items-center justify-between bg-gray-50 dark:bg-slate-800/30 hover:bg-white dark:hover:bg-slate-800 border border-border-light/50 dark:border-border-dark rounded-xl px-4 py-4 transition-all"
                                            >
                                                {editingBrand === brand.id ? (
                                                    <form onSubmit={(e) => { e.preventDefault(); saveEdit(); }} className="flex flex-1 items-center gap-2">
                                                        <input
                                                            autoFocus
                                                            value={editName}
                                                            onChange={(e) => setEditName(e.target.value)}
                                                            onKeyDown={(e) => e.key === 'Escape' && setEditingBrand(null)}
                                                            aria-label="Brand name"
                                                            className="flex-1 min-w-0 bg-white dark:bg-slate-900 border border-primary rounded-lg px-3 py-1.5 text-sm font-bold text-text-main dark:text-text-main-dark outline-none"
                                                        />
                                                        <button type="submit" disabled={!editName.trim()} aria-label="Save name" className="p-1.5 bg-primary text-slate-900 rounded-lg disabled:opacity-50"><span className="material-symbols-outlined text-[18px]">check</span></button>
                                                        <button type="button" onClick={() => setEditingBrand(null)} aria-label="Cancel" className="p-1.5 text-text-muted hover:bg-gray-200 dark:hover:bg-slate-700 rounded-lg"><span className="material-symbols-outlined text-[18px]">close</span></button>
                                                    </form>
                                                ) : (
                                                    <span className="font-bold text-sm tracking-widest uppercase text-text-main dark:text-text-main-dark">{brand.name}</span>
                                                )}
                                                {isManager && editingBrand !== brand.id && (
                                                    <div className="flex items-center gap-1">
                                                    <button
                                                        onClick={() => startEdit(brand.id, brand.name)}
                                                        aria-label={`Edit ${brand.name}`}
                                                        className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 p-1.5 hover:bg-primary/20 text-text-muted hover:text-text-main rounded-lg transition-all"
                                                    >
                                                        <span className="material-symbols-outlined text-[18px]">edit</span>
                                                    </button>
                                                    <button
                                                        onClick={() => {
                                                            if (confirm(`Delete brand "${brand.name}"?`)) deleteBrand(brand.id);
                                                        }}
                                                        className="opacity-0 group-hover:opacity-100 p-1.5 hover:bg-red-500/10 text-text-muted hover:text-red-500 rounded-lg transition-all"
                                                    >
                                                        <span className="material-symbols-outlined text-[18px]">delete</span>
                                                    </button>
                                                    </div>
                                                )}
                                            </motion.div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </motion.section>

                        {/* Creative Types Section */}
                        <motion.section
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.1 }}
                            className="bg-surface-light dark:bg-surface-dark border border-border-light dark:border-border-dark rounded-3xl p-8 shadow-sm flex flex-col gap-6 transition-colors"
                        >
                            <div className="flex items-center gap-3">
                                <span className="material-symbols-outlined text-purple-500 p-2 bg-purple-500/10 rounded-xl font-bold">category</span>
                                <h2 className="text-2xl font-bold dark:text-text-main-dark">Types</h2>
                            </div>

                            {isManager && (
                                <form onSubmit={handleAddType} className="flex gap-2">
                                    <input
                                        type="text"
                                        value={newType}
                                        onChange={(e) => setNewType(e.target.value)}
                                        placeholder="Add type..."
                                        className="flex-1 bg-gray-50 dark:bg-slate-800/50 border border-border-light dark:border-border-dark rounded-xl px-4 py-3 text-text-main dark:text-text-main-dark font-semibold focus:outline-none focus:border-purple-500 transition-all shadow-inner"
                                    />
                                    <button
                                        type="submit"
                                        disabled={!newType.trim()}
                                        className="bg-purple-500 hover:bg-purple-600 disabled:opacity-50 disabled:cursor-not-allowed text-white px-6 py-2.5 rounded-xl font-bold transition-all shadow-lg shadow-purple-500/20 flex items-center justify-center uppercase tracking-widest text-xs"
                                    >
                                        <span className="material-symbols-outlined text-[20px]">add</span>
                                    </button>
                                </form>
                            )}

                            <div className="flex flex-col gap-2">
                                {creativeTypes.length === 0 ? (
                                    <div className="text-center py-10 text-text-muted opacity-50 flex flex-col items-center gap-2">
                                        <span className="material-symbols-outlined text-4xl">inventory_2</span>
                                        <p className="text-sm">No types added yet.</p>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 gap-2 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                                        {creativeTypes.map((type) => (
                                            <motion.div
                                                layout
                                                key={type.id}
                                                className="group flex items-center justify-between bg-gray-50 dark:bg-slate-800/30 hover:bg-white dark:hover:bg-slate-800 border border-border-light/50 dark:border-border-dark rounded-xl px-4 py-4 transition-all"
                                            >
                                                <span className="font-bold text-sm tracking-widest uppercase text-text-main dark:text-text-main-dark">{type.name}</span>
                                                {isManager && (
                                                    <button
                                                        onClick={() => {
                                                            if (confirm(`Delete creative type "${type.name}"?`)) deleteCreativeType(type.id);
                                                        }}
                                                        className="opacity-0 group-hover:opacity-100 p-1.5 hover:bg-red-500/10 text-text-muted hover:text-red-500 rounded-lg transition-all"
                                                    >
                                                        <span className="material-symbols-outlined text-[18px]">delete</span>
                                                    </button>
                                                )}
                                            </motion.div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </motion.section>

                        {/* Scopes Section */}
                        <motion.section
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.2 }}
                            className="bg-surface-light dark:bg-surface-dark border border-border-light dark:border-border-dark rounded-3xl p-8 shadow-sm flex flex-col gap-6 transition-colors"
                        >
                            <div className="flex items-center gap-3">
                                <span className="material-symbols-outlined text-green-500 p-2 bg-green-500/10 rounded-xl font-bold">scope</span>
                                <h2 className="text-2xl font-bold dark:text-text-main-dark">Scopes</h2>
                            </div>

                            {isManager && (
                                <form onSubmit={handleAddScope} className="flex gap-2">
                                    <input
                                        type="text"
                                        value={newScope}
                                        onChange={(e) => setNewScope(e.target.value)}
                                        placeholder="Add scope..."
                                        className="flex-1 bg-gray-50 dark:bg-slate-800/50 border border-border-light dark:border-border-dark rounded-xl px-4 py-3 text-text-main dark:text-text-main-dark font-semibold focus:outline-none focus:border-green-500 transition-all shadow-inner"
                                    />
                                    <button
                                        type="submit"
                                        disabled={!newScope.trim()}
                                        className="bg-green-500 hover:bg-green-600 disabled:opacity-50 disabled:cursor-not-allowed text-white px-6 py-2.5 rounded-xl font-bold transition-all shadow-lg shadow-green-500/20 flex items-center justify-center uppercase tracking-widest text-xs"
                                    >
                                        <span className="material-symbols-outlined text-[20px]">add</span>
                                    </button>
                                </form>
                            )}

                            <div className="flex flex-col gap-2">
                                {scopes.length === 0 ? (
                                    <div className="text-center py-10 text-text-muted opacity-50 flex flex-col items-center gap-2">
                                        <span className="material-symbols-outlined text-4xl">inventory_2</span>
                                        <p className="text-sm">No scopes added yet.</p>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 gap-2 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                                        {scopes.map((scope) => (
                                            <motion.div
                                                layout
                                                key={scope.id}
                                                className="group flex items-center justify-between bg-gray-50 dark:bg-slate-800/30 hover:bg-white dark:hover:bg-slate-800 border border-border-light/50 dark:border-border-dark rounded-xl px-4 py-4 transition-all"
                                            >
                                                <span className="font-bold text-sm tracking-widest uppercase text-text-main dark:text-text-main-dark">{scope.name}</span>
                                                {isManager && (
                                                    <button
                                                        onClick={() => {
                                                            if (confirm(`Delete scope "${scope.name}"?`)) deleteScope(scope.id);
                                                        }}
                                                        className="opacity-0 group-hover:opacity-100 p-1.5 hover:bg-red-500/10 text-text-muted hover:text-red-500 rounded-lg transition-all"
                                                    >
                                                        <span className="material-symbols-outlined text-[18px]">delete</span>
                                                    </button>
                                                )}
                                            </motion.div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </motion.section>
                    </div>
                </div>
            </main>
        </div>
    );
};
