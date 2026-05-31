import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Printer, Award, Flame, Route, Clock, Star } from "lucide-react";

interface DiplomaStudent {
  id: string;
  full_name: string;
  display_name: string;
  team_name: string;
  yearPoints: number;
  yearKm: number;
  yearMinutes: number;
  yearStreak: number;
  schoolYear: string;
}

function DiplomaCard({ student }: { student: DiplomaStudent }) {
  const totalHours = Math.floor(student.yearMinutes / 60);
  const remainingMins = student.yearMinutes % 60;
  const minutesLabel = totalHours > 0 ? `${totalHours}h ${remainingMins}min` : `${student.yearMinutes}min`;

  return (
    <div className="diploma-card" data-testid={`diploma-card-${student.id}`}>
      <div className="diploma-inner">
        {/* Header */}
        <div className="diploma-header">
          <div className="diploma-school">Pöide Kool</div>
          <div className="diploma-title">LIIKUMISDIPLOM</div>
          <div className="diploma-year">{student.schoolYear}</div>
        </div>

        {/* Decorative divider */}
        <div className="diploma-divider">
          <span className="diploma-star">★</span>
          <span className="diploma-star">★</span>
          <span className="diploma-star">★</span>
        </div>

        {/* Recipient */}
        <div className="diploma-recipient-label">Tunnustusega on pärjatud</div>
        <div className="diploma-name" data-testid={`diploma-name-${student.id}`}>
          {student.full_name}
        </div>
        <div className="diploma-team" data-testid={`diploma-team-${student.id}`}>
          {student.team_name}
        </div>

        {/* Achievement text */}
        <div className="diploma-achievement">
          aktiivse liikumise eest õppeaastal {student.schoolYear}
        </div>

        {/* Stats grid — always show all 4 */}
        <div className="diploma-stats">
          <div className="diploma-stat">
            <div className="diploma-stat-icon">
              <Award size={20} />
            </div>
            <div className="diploma-stat-value">{student.yearPoints}</div>
            <div className="diploma-stat-label">aktiivset päeva</div>
          </div>
          <div className="diploma-stat">
            <div className="diploma-stat-icon">
              <Flame size={20} />
            </div>
            <div className="diploma-stat-value">{student.yearStreak}</div>
            <div className="diploma-stat-label">pikim seeria</div>
          </div>
          <div className="diploma-stat">
            <div className="diploma-stat-icon">
              <Route size={20} />
            </div>
            <div className="diploma-stat-value">{student.yearKm > 0 ? student.yearKm.toLocaleString("et-EE") : "—"}</div>
            <div className="diploma-stat-label">kilomeetrit</div>
          </div>
          <div className="diploma-stat">
            <div className="diploma-stat-icon">
              <Clock size={20} />
            </div>
            <div className="diploma-stat-value">
              {student.yearMinutes > 0 ? minutesLabel : "—"}
            </div>
            <div className="diploma-stat-label">liikumist kokku</div>
          </div>
        </div>

        {/* Footer */}
        <div className="diploma-footer">
          <div className="diploma-footer-line" />
          <div className="diploma-footer-text">
            <Star size={12} className="inline mr-1" />
            Tubli töö! Jätka liikumist!
            <Star size={12} className="inline ml-1" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Diplomid() {
  const { data: diplomas = [], isLoading } = useQuery<DiplomaStudent[]>({
    queryKey: ["/api/diplomid"],
  });

  return (
    <>
      <style>{`
        @page {
          size: A4 portrait;
          margin: 0;
        }

        .diploma-card {
          width: 210mm;
          height: 297mm;
          box-sizing: border-box;
          page-break-after: always;
          break-after: page;
          display: flex;
          align-items: center;
          justify-content: center;
          background: white;
          padding: 16mm;
        }

        .diploma-inner {
          width: 100%;
          height: 100%;
          border: 3px solid #1a472a;
          border-radius: 8px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          padding: 14mm;
          box-sizing: border-box;
          position: relative;
          background: white;
        }

        .diploma-inner::before {
          content: '';
          position: absolute;
          inset: 5px;
          border: 1px solid #1a472a;
          border-radius: 5px;
          pointer-events: none;
          opacity: 0.4;
        }

        .diploma-header {
          text-align: center;
          margin-bottom: 6mm;
        }

        .diploma-school {
          font-size: 13pt;
          font-weight: 600;
          letter-spacing: 0.15em;
          color: #2d6a4f;
          text-transform: uppercase;
          margin-bottom: 2mm;
        }

        .diploma-title {
          font-size: 28pt;
          font-weight: 800;
          letter-spacing: 0.08em;
          color: #1a472a;
          text-transform: uppercase;
          line-height: 1.1;
        }

        .diploma-year {
          font-size: 11pt;
          color: #6b7280;
          margin-top: 2mm;
          letter-spacing: 0.05em;
        }

        .diploma-divider {
          display: flex;
          align-items: center;
          gap: 8px;
          margin: 5mm 0;
          color: #d4a017;
        }

        .diploma-star {
          font-size: 16pt;
          color: #d4a017;
        }

        .diploma-recipient-label {
          font-size: 10pt;
          color: #6b7280;
          letter-spacing: 0.05em;
          text-transform: uppercase;
          margin-bottom: 3mm;
          font-style: italic;
        }

        .diploma-name {
          font-size: 30pt;
          font-weight: 800;
          color: #111827;
          text-align: center;
          line-height: 1.1;
          margin-bottom: 2mm;
        }

        .diploma-team {
          font-size: 12pt;
          font-weight: 600;
          color: #2d6a4f;
          text-align: center;
          margin-bottom: 4mm;
          letter-spacing: 0.03em;
        }

        .diploma-achievement {
          font-size: 11pt;
          color: #374151;
          text-align: center;
          font-style: italic;
          margin-bottom: 8mm;
        }

        .diploma-stats {
          display: flex;
          gap: 6mm;
          justify-content: center;
          flex-wrap: wrap;
          margin-bottom: 8mm;
        }

        .diploma-stat {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 2px;
          background: #f0fdf4;
          border: 1px solid #bbf7d0;
          border-radius: 6px;
          padding: 5mm 7mm;
          min-width: 28mm;
        }

        .diploma-stat-icon {
          color: #16a34a;
          margin-bottom: 1mm;
        }

        .diploma-stat-value {
          font-size: 18pt;
          font-weight: 800;
          color: #111827;
          line-height: 1;
        }

        .diploma-stat-label {
          font-size: 8pt;
          color: #6b7280;
          text-align: center;
          margin-top: 1mm;
        }

        .diploma-footer {
          width: 100%;
          text-align: center;
          margin-top: auto;
        }

        .diploma-footer-line {
          border-top: 1px solid #d1d5db;
          margin-bottom: 3mm;
        }

        .diploma-footer-text {
          font-size: 9pt;
          color: #9ca3af;
          letter-spacing: 0.03em;
        }

        @media screen {
          .diploma-card {
            width: 210mm;
            min-height: 297mm;
            margin: 0 auto 32px auto;
            box-shadow: 0 4px 24px rgba(0,0,0,0.12);
          }
        }

        @media print {
          .print-hide {
            display: none !important;
          }
          nav, header {
            display: none !important;
          }
          body {
            background: white !important;
          }
          .diploma-screen-wrapper {
            padding: 0 !important;
            background: white !important;
            min-height: unset !important;
          }
        }
      `}</style>

      {/* Top bar — screen only */}
      <div className="print-hide sticky top-0 z-20 bg-background border-b border-border px-6 py-3 flex items-center gap-3">
        <div>
          <span className="text-sm font-semibold text-foreground">Isiklikud diplomid</span>
          {!isLoading && (
            <span className="text-xs text-muted-foreground ml-2">{diplomas.length} diplomi eelvaade</span>
          )}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Button
            onClick={() => window.print()}
            className="gap-2"
            data-testid="button-print-all"
            disabled={isLoading || diplomas.length === 0}
          >
            <Printer className="w-4 h-4" />
            Prindi kõik
          </Button>
        </div>
      </div>

      <div className="diploma-screen-wrapper bg-muted/40 py-8 min-h-[calc(100vh-57px)]">
        {isLoading ? (
          <div className="max-w-3xl mx-auto space-y-8 px-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="w-full h-[297mm] rounded-lg" />
            ))}
          </div>
        ) : diplomas.length === 0 ? (
          <div className="flex items-center justify-center h-64 text-muted-foreground">
            Aktiivseid õpilasi ei leitud (kõigil 0 aktiivsuspäeva õppeaastal).
          </div>
        ) : (
          diplomas.map(student => (
            <DiplomaCard key={student.id} student={student} />
          ))
        )}
      </div>
    </>
  );
}
