import React, { useMemo } from 'react';
import { useAuth } from '../../../contexts/AuthContext';
import { tenantStore } from '../../../lib/supabase';
import { schoolAdminStore } from '../../../lib/schoolAdminStore';

export type ProctorMenuKey =
  | 'beranda'
  | 'status_peserta'
  | 'daftar_peserta'
  | 'status_tes'
  | 'request_reset_login'
  | 'daftar_login'
  | 'kelompok_tes'
  | 'laporan_pengolahan';

interface ProctorBerandaViewProps {
  schoolId: string;
}

interface PieSliceData {
  key: 'belum_login' | 'mengerjakan' | 'login' | 'selesai';
  label: string;
  value: number;
  color: string;
}

interface SessionChartCardData {
  id: string;
  kodeTes: string;
  sessionTitle: string;
  totalPeserta: number;
  belumLogin: number;
  login: number;
  mengerjakan: number;
  selesai: number;
}

const polarToCartesian = (cx: number, cy: number, r: number, angleDeg: number) => {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
};

const describeSlicePath = (
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
): string => {
  const start = polarToCartesian(cx, cy, r, startAngle);
  const end = polarToCartesian(cx, cy, r, endAngle);
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)} Z`;
};

const SessionPieChart: React.FC<{ data: SessionChartCardData }> = ({ data }) => {
  const slices: PieSliceData[] = [
    {
      key: 'belum_login',
      label: 'Peserta Belum Login',
      value: data.belumLogin,
      color: '#38579d',
    },
    {
      key: 'mengerjakan',
      label: 'Peserta Mengerjakan Tes',
      value: data.mengerjakan,
      color: '#2ecc71',
    },
    {
      key: 'login',
      label: 'Peserta Login',
      value: data.login,
      color: '#4eb3f7',
    },
    {
      key: 'selesai',
      label: 'Peserta Selesai Mengerjakan Tes',
      value: data.selesai,
      color: '#dc3a3a',
    },
  ];

  const total = data.totalPeserta;
  const cx = 180;
  const cy = 128;
  const radius = 92;

  const renderedSlices = useMemo(() => {
    let cursorAngle = -90;
    let zeroStackIndex = 0;

    return slices.map((slice) => {
      const fraction = total > 0 ? slice.value / total : 0;
      const sweep = fraction * 360;
      const startAngle = cursorAngle;
      const endAngle = cursorAngle + sweep;

      let labelAngle: number;
      if (sweep > 0.01) {
        labelAngle = startAngle + sweep / 2;
      } else {
        labelAngle = cursorAngle + zeroStackIndex * 10;
        zeroStackIndex += 1;
      }

      cursorAngle = endAngle;

      const edgePt = polarToCartesian(cx, cy, radius, labelAngle);
      const kneeRadius = radius + 14 + (slice.value === 0 ? zeroStackIndex * 2 : 0);
      const kneePt = polarToCartesian(cx, cy, kneeRadius, labelAngle);
      const isRightSide = Math.cos((labelAngle * Math.PI) / 180) >= -0.05;
      const endX = isRightSide ? kneePt.x + 14 : kneePt.x - 14;
      const textX = isRightSide ? endX + 4 : endX - 4;

      return {
        ...slice,
        startAngle,
        endAngle,
        sweep,
        edgePt,
        kneePt,
        endX,
        textX,
        isRightSide,
      };
    });
  }, [data.belumLogin, data.login, data.mengerjakan, data.selesai, total]);

  const nonZeroCount = slices.filter((s) => s.value > 0).length;

  return (
    <div className="bg-white rounded-md border border-slate-200/80 shadow-xs p-5 flex flex-col justify-between relative">
      {/* Top-right Total Peserta pill matching screenshot */}
      <div className="flex justify-end mb-1">
        <span className="inline-flex items-center px-4 py-2 rounded-md bg-[#e1f0ff] text-[#0095ff] text-xs font-semibold tabular-nums">
          Total Peserta : {total}
        </span>
      </div>

      {/* Centered Pie SVG with leader lines & external counts */}
      <div className="flex items-center justify-center">
        <svg
          viewBox="0 0 360 256"
          className="w-full max-w-[360px] h-auto overflow-visible"
          role="img"
          aria-label={`Diagram peserta ${data.sessionTitle}`}
        >
          {total === 0 ? (
            <circle
              cx={cx}
              cy={cy}
              r={radius}
              fill="#e2e8f0"
              stroke="#ffffff"
              strokeWidth={1.5}
            />
          ) : nonZeroCount === 1 ? (
            (() => {
              const single = renderedSlices.find((s) => s.value > 0)!;
              return (
                <circle
                  cx={cx}
                  cy={cy}
                  r={radius}
                  fill={single.color}
                  stroke="#ffffff"
                  strokeWidth={1.5}
                >
                  <title>{`${single.label}: ${single.value}`}</title>
                </circle>
              );
            })()
          ) : (
            renderedSlices
              .filter((s) => s.value > 0)
              .map((s) => (
                <path
                  key={s.key}
                  d={describeSlicePath(cx, cy, radius, s.startAngle, s.endAngle)}
                  fill={s.color}
                  stroke="#ffffff"
                  strokeWidth={1.5}
                >
                  <title>{`${s.label}: ${s.value}`}</title>
                </path>
              ))
          )}

          {/* Leader lines & count labels */}
          {renderedSlices.map((s) => (
            <g key={`lbl-${s.key}`}>
              <polyline
                fill="none"
                stroke={s.color}
                strokeWidth={1}
                points={`${s.edgePt.x.toFixed(1)},${s.edgePt.y.toFixed(1)} ${s.kneePt.x.toFixed(
                  1
                )},${s.kneePt.y.toFixed(1)} ${s.endX.toFixed(1)},${s.kneePt.y.toFixed(1)}`}
              />
              <text
                x={s.textX}
                y={s.kneePt.y + 4}
                textAnchor={s.isRightSide ? 'start' : 'end'}
                className="fill-slate-800 text-[12px] font-bold tabular-nums"
              >
                {s.value}
              </text>
            </g>
          ))}
        </svg>
      </div>

      {/* 2x2 Legend matching screenshot */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2.5 pt-2 max-w-md mx-auto w-full text-xs text-slate-700">
        {slices.map((s) => (
          <div key={`leg-${s.key}`} className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-4 h-3 rounded-[2px] shrink-0"
              style={{ backgroundColor: s.color }}
            />
            <span className="truncate font-medium">{s.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const ProctorBerandaView: React.FC<ProctorBerandaViewProps> = ({ schoolId }) => {
  const { user, currentSchool } = useAuth();

  const students = tenantStore.getStudents(schoolId);
  const exams = tenantStore.getExams(schoolId);
  const sessions = tenantStore.getSessions(schoolId);
  const proctors = tenantStore.getProctors(schoolId);
  const assignments = schoolAdminStore.getProctorAssignments(schoolId);
  const sessionSlots = schoolAdminStore.getSessionSlots(schoolId);
  const allocations = schoolAdminStore.getParticipantAllocations(schoolId);

  const activeExam =
    exams.find((e) => e.status === 'ongoing') ||
    exams.find((e) => e.status === 'scheduled') ||
    exams[0] ||
    null;

  const matchedProctor = proctors.find(
    (p) =>
      p.user_id === user?.id ||
      p.full_name.toLowerCase() === (user?.full_name || '').toLowerCase()
  );
  const myAssignments = assignments.filter(
    (a) =>
      (matchedProctor && a.proctor_id === matchedProctor.id) ||
      a.proctor_name.toLowerCase() === (user?.full_name || '').toLowerCase()
  );

  const npsnClean = (currentSchool?.npsn || '05060108').trim();
  const npsnSuffix = npsnClean.slice(-2);
  const examIndex = activeExam ? Math.max(0, exams.findIndex((e) => e.id === activeExam.id)) : 0;
  const kodeTes = `SIMSINTESA${npsnSuffix}${String(examIndex + 1).padStart(2, '0')}`;

  const proctorIdDisplay =
    matchedProctor?.nip?.trim() ||
    `P${npsnClean}-${(matchedProctor?.id || user?.id || 'SINT').slice(0, 4).toUpperCase()}`;

  const schoolDisplay = `${(currentSchool?.name || 'SATUAN PENDIDIKAN').toUpperCase()}${
    myAssignments[0]?.room_name ? ` - ${myAssignments[0].room_name.toUpperCase()}` : ''
  }`;

  const sessionCards = useMemo<SessionChartCardData[]>(() => {
    const activeStudents = students.filter((st) => st.is_active !== false);
    const effectiveSlots =
      sessionSlots.length > 0
        ? sessionSlots
        : [{ id: '1', name: 'Sesi 1', start_time: '07:30', end_time: '09:30' }];

    const examAllocations = activeExam
      ? allocations.filter((a) => a.exam_id === activeExam.id)
      : allocations;

    return effectiveSlots.map((slot, idx) => {
      const slotAllocs = examAllocations.filter((a) => a.session_id === slot.id);

      const slotStudents =
        slotAllocs.length > 0
          ? activeStudents.filter((st) =>
              slotAllocs.some((a) => a.student_id === st.id)
            )
          : examAllocations.length === 0 && idx === 0
          ? activeStudents
          : [];

      let belumLogin = 0;
      let login = 0;
      let mengerjakan = 0;
      let selesai = 0;

      slotStudents.forEach((st) => {
        const sess =
          sessions.find(
            (s) =>
              s.student_id === st.id && (!activeExam || s.exam_id === activeExam.id)
          ) || sessions.find((s) => s.student_id === st.id);

        if (sess?.status === 'submitted' || sess?.status === 'graded') {
          selesai += 1;
        } else if (sess?.status === 'in_progress') {
          mengerjakan += 1;
        } else if (sess && (sess.ip_address || sess.started_at)) {
          login += 1;
        } else {
          belumLogin += 1;
        }
      });

      return {
        id: slot.id,
        kodeTes,
        sessionTitle: slot.name || `Sesi ${idx + 1}`,
        totalPeserta: slotStudents.length,
        belumLogin,
        login,
        mengerjakan,
        selesai,
      };
    });
  }, [students, sessionSlots, allocations, activeExam, sessions, kodeTes]);

  return (
    <div className="space-y-4">
      {/* 1. Top Proctor Identity Card matching screenshot */}
      <div className="bg-white rounded-md border border-slate-200/80 shadow-xs px-6 py-5">
        <div className="space-y-2.5 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4">
            <span className="w-36 font-bold text-slate-700 shrink-0">Status Proktor</span>
            <span className="text-slate-400 font-medium">
              {matchedProctor?.is_active === false ? 'Non Active' : 'Active'}
            </span>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4">
            <span className="w-36 font-bold text-slate-700 shrink-0">Id Proktor</span>
            <span className="text-slate-400 font-mono font-medium">{proctorIdDisplay}</span>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4">
            <span className="w-36 font-bold text-slate-700 shrink-0">Sekolah</span>
            <span className="text-slate-400 font-medium">{schoolDisplay}</span>
          </div>
        </div>
      </div>

      {/* 2. Section Heading Card matching screenshot */}
      <div className="bg-white rounded-md border border-slate-200/80 shadow-xs px-6 py-4">
        <h2 className="text-xs font-bold text-slate-700">Data Statistic Peserta</h2>
      </div>

      {/* 3. Session Header + Pie Chart Cards Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {sessionCards.map((card) => (
          <div key={card.id} className="space-y-4">
            <div className="bg-white rounded-md border border-slate-200/80 shadow-xs px-6 py-4">
              <div className="text-xs font-bold text-slate-700 font-mono">{card.kodeTes}</div>
              <div className="text-xs text-slate-400 mt-1">{card.sessionTitle}</div>
            </div>

            <SessionPieChart data={card} />
          </div>
        ))}
      </div>
    </div>
  );
};
