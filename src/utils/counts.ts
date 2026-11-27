import { useEffect, useMemo, useState } from 'react';
import { useTaskContext } from '../context/TaskContext';
import { collection, onSnapshot, setDoc, deleteDoc, doc } from 'firebase/firestore';
import toast from 'react-hot-toast';
import { db } from '../firebase';
import { format } from 'date-fns';
import { rateIndex, NOT_COUNTED_ROWS, REWORK_STATIC_ROW, REWORK_VIDEO_ROW, type Count } from './points';
import { isSynced, syncedDay, mediaKind, unitsOf } from './taskType';
import type { Task } from '../types';

const col = collection(db, 'counts');

/** Live list of every typed count (small: <= designers x tasks x days). */
export const useCounts = () => {
    const [counts, setCounts] = useState<Count[]>([]);
    useEffect(() => onSnapshot(col, s => setCounts(s.docs.map(d => d.data() as Count)),
        e => toast.error('Firestore: ' + e.message)), []);
    return counts;
};

/** Save one cell; 0 / empty removes it. */
export const saveCount = (designerId: string, date: string, k: number, count: number) => {
    const ref = doc(col, `${designerId}_${date}_${k}`);
    return (count > 0 ? setDoc(ref, { designerId, date, k, count }) : deleteDoc(ref))
        .catch(e => toast.error(e.message));
};

/** Rework hours: each task sent back adds 45 min (static) or 60 min (video, podcast) on the day it was last sent back. Changes (<30 mins) are not counted. */
export const reworkCounts = (tasks: Task[]): Count[] => tasks.filter(t => (t.reworkCount || 0) > 0 && t.reworkedAt).map(t => ({
    designerId: t.designerId, date: format(new Date(t.reworkedAt!), 'yyyy-MM-dd'),
    k: mediaKind(t.creativeType) === 'video' ? REWORK_VIDEO_ROW : REWORK_STATIC_ROW, count: t.reworkCount!,
}));

/** Every point earned: numbers typed in the Daily Log plus each task that is In review or Approved (as many of its rate-card type as it has sub-tasks, on the day it was first submitted). */
export const usePointEntries = (): Count[] => {
    const counts = useCounts();
    const { allTasks } = useTaskContext();
    return useMemo(() => [
        ...counts.filter(c => !NOT_COUNTED_ROWS.includes(c.k)), // old typed Misc / rework numbers are dropped
        ...reworkCounts(allTasks),
        ...allTasks.flatMap(t => {
            const k = isSynced(t) ? rateIndex(t.creativeType) : -1;
            if (k < 0) return [];
            return [{ designerId: t.designerId, date: syncedDay(t), k, count: unitsOf(t) }];
        }),
    ], [counts, allTasks]);
};
