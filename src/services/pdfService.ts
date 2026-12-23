import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatInr, type TravelPlanResponse } from '../shared/types';

function safeCurrency(amount: number): string {
  // jsPDF default Helvetica does not include the ₹ glyph consistently across PDF viewers; use INR cleanly
  return `INR ${Math.round(amount).toLocaleString('en-IN')}`;
}

export function downloadTravelPlanPdf(plan: TravelPlanResponse): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 14;
  let y = 16;

  // Header Banner
  doc.setFillColor(20, 43, 74); // #142B4A
  doc.rect(0, 0, pageWidth, 34, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('TripMate AI', margin, 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(19, 184, 166); // #13B8A6
  doc.text('Your Smart Travel Companion', margin, 20);

  doc.setTextColor(234, 244, 255);
  doc.setFontSize(11);
  doc.text(`${plan.origin}  ->  ${plan.destination}`, margin, 28);

  doc.setFontSize(8.5);
  doc.text(`Trip ID: ${plan.trip_id}`, pageWidth - margin, 14, { align: 'right' });
  doc.text(
    `${plan.travel_dates.departure} to ${plan.travel_dates.return}  (${plan.travel_dates.days} days)`,
    pageWidth - margin,
    20,
    { align: 'right' }
  );
  doc.text(
    `${plan.travellers} traveller(s)  |  Status: ${plan.status.toUpperCase()}`,
    pageWidth - margin,
    28,
    { align: 'right' }
  );

  y = 42;

  // Summary Section
  doc.setTextColor(20, 43, 74);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Trip Summary', margin, y);
  y += 6;

  doc.setTextColor(32, 43, 60);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const summaryLines = doc.splitTextToSize(plan.summary, pageWidth - margin * 2);
  doc.text(summaryLines, margin, y);
  y += summaryLines.length * 4.8 + 4;

  // Warnings note if partial
  if (plan.warnings.length > 0) {
    doc.setFillColor(255, 247, 237);
    doc.setDrawColor(255, 159, 67);
    const warnText = doc.splitTextToSize(
      `Important Notes: ${plan.warnings.slice(0, 3).join(' ')}`,
      pageWidth - margin * 2 - 6
    );
    const boxH = warnText.length * 4.2 + 6;
    doc.roundedRect(margin, y, pageWidth - margin * 2, boxH, 2, 2, 'FD');
    doc.setTextColor(120, 60, 10);
    doc.setFontSize(8.2);
    doc.text(warnText, margin + 3, y + 5);
    y += boxH + 6;
  }

  // Budget Breakdown Table
  doc.setTextColor(20, 43, 74);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('Budget Breakdown', margin, y);
  y += 3;

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['Category', 'Estimated Cost']],
    body: [
      ['Flights / Intercity Transit', safeCurrency(plan.budget_breakdown.flight)],
      ['Accommodation', safeCurrency(plan.budget_breakdown.hotel)],
      ['Food & Dining', safeCurrency(plan.budget_breakdown.food)],
      ['Local Transport', safeCurrency(plan.budget_breakdown.transport)],
      ['Sightseeing & Activities', safeCurrency(plan.budget_breakdown.activities)],
      ['Shopping Allowance', safeCurrency(plan.budget_breakdown.shopping || 0)],
      ['Other / Buffer', safeCurrency(plan.budget_breakdown.other)],
      ['TOTAL ESTIMATED BUDGET', safeCurrency(plan.budget_breakdown.total)],
      ['ESTIMATED COST PER PERSON', safeCurrency(plan.budget_breakdown.per_person)],
      ['USER TARGET BUDGET', safeCurrency(plan.budget_breakdown.user_budget)],
    ],
    headStyles: { fillColor: [20, 43, 74], textColor: 255, fontSize: 9 },
    bodyStyles: { fontSize: 8.8, textColor: [32, 43, 60] },
    alternateRowStyles: { fillColor: [245, 247, 250] },
    didParseCell: (data) => {
      if (data.row.index >= 7 && data.section === 'body') {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [234, 244, 255];
      }
    },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;

  // Flights Table
  if (plan.flight_details.length > 0) {
    if (y > 235) {
      doc.addPage();
      y = 18;
    }
    doc.setTextColor(20, 43, 74);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('Flight & Transit Options', margin, y);
    y += 3;

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Carrier', 'Route', 'Typical Timing', 'Duration', 'Price / Source']],
      body: plan.flight_details.map((f) => [
        `${f.airline}\n${f.flight_number}`,
        `${f.departure_location} -> ${f.arrival_location}`,
        `${f.departure_time} - ${f.arrival_time}`,
        f.duration,
        `${f.price_label.replace(/₹/g, 'INR ')}\n(${f.source.replace('_', ' ')})`,
      ]),
      headStyles: { fillColor: [32, 62, 99], textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 8, textColor: [32, 43, 60] },
      alternateRowStyles: { fillColor: [245, 247, 250] },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;
  }

  // Hotels Table
  if (plan.hotel_recommendations.length > 0) {
    if (y > 235) {
      doc.addPage();
      y = 18;
    }
    doc.setTextColor(20, 43, 74);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('Hotel Recommendations', margin, y);
    y += 3;

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Hotel Name', 'Location', 'Category', 'Est. Rate', 'Facilities']],
      body: plan.hotel_recommendations.map((h) => [
        h.name,
        h.location,
        h.category,
        h.price_label.replace(/₹/g, 'INR '),
        h.facilities.slice(0, 4).join(', ') || 'Check listing',
      ]),
      headStyles: { fillColor: [19, 184, 166], textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 8, textColor: [32, 43, 60] },
      alternateRowStyles: { fillColor: [245, 247, 250] },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 9;
  }

  // Day-by-Day Itinerary
  doc.addPage();
  y = 18;
  doc.setTextColor(20, 43, 74);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text('Day-by-Day Itinerary', margin, y);
  y += 7;

  for (const day of plan.daily_itinerary) {
    if (y > 235) {
      doc.addPage();
      y = 18;
    }
    doc.setFillColor(234, 244, 255);
    doc.roundedRect(margin, y, pageWidth - margin * 2, 9, 1.5, 1.5, 'F');
    doc.setTextColor(20, 43, 74);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(`Day ${day.day} (${day.date})  —  ${day.theme}`, margin + 3, y + 6);
    doc.setFontSize(8.5);
    doc.text(
      `Est. ${formatInr(day.estimated_daily_cost_inr).replace(/₹/g, 'INR ')}`,
      pageWidth - margin - 3,
      y + 6,
      { align: 'right' }
    );
    y += 11;

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Time', 'Activity', 'Details', 'Duration']],
      body: day.slots.map((s) => [s.time_of_day, s.title, s.description, s.duration]),
      headStyles: { fillColor: [20, 43, 74], textColor: 255, fontSize: 8 },
      bodyStyles: { fontSize: 8, textColor: [32, 43, 60] },
      columnStyles: { 0: { cellWidth: 22 }, 1: { cellWidth: 42 }, 3: { cellWidth: 22 } },
    });

    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 3;

    if (day.food_recommendations.length > 0) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8.2);
      doc.setTextColor(113, 128, 150);
      const foodLine = doc.splitTextToSize(
        `Local food picks: ${day.food_recommendations.join(', ')}`,
        pageWidth - margin * 2
      );
      doc.text(foodLine, margin, y + 3);
      y += foodLine.length * 4 + 6;
    } else {
      y += 4;
    }
  }

  // Final Recommendations
  if (plan.travel_recommendations.length > 0) {
    if (y > 235) {
      doc.addPage();
      y = 18;
    }
    doc.setTextColor(20, 43, 74);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text('Personalised Recommendations', margin, y);
    y += 3;

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      head: [['Category', 'Recommendation', 'Guidance']],
      body: plan.travel_recommendations.map((r) => [r.category, r.title, r.detail]),
      headStyles: { fillColor: [32, 62, 99], textColor: 255, fontSize: 8.5 },
      bodyStyles: { fontSize: 8.2, textColor: [32, 43, 60] },
      columnStyles: { 0: { cellWidth: 30 }, 1: { cellWidth: 46 } },
    });
  }

  const safeSlug = plan.destination.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 32);
  doc.save(`TripMate-AI-${safeSlug}-${plan.travel_dates.departure}.pdf`);
}
