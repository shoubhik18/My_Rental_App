import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseServiceKey);

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  
  try {
    const { searchParams } = new URL(request.url);
    const user_id = searchParams.get('user_id');
    const user_type = searchParams.get('user_type');

    if (!user_id || !user_type) {
      return NextResponse.json(
        { error: 'User information required' },
        { status: 400 }
      );
    }

    console.log('Fetching contract:', id);

    // Fetch contract with all related data
    const { data: contract, error } = await supabase
      .from('tenant_contracts')
      .select(`
        id,
        contract_start_date,
        contract_end_date,
        rent_amount,
        advance_received,
        security_deposit,
        rent_increment_percentage,
        last_rent_increment_date,
        status,
        created_at,
        tenant:user_profiles!tenant_contracts_tenant_id_fkey(
          id,
          full_name,
          email,
          phone_number
        ),
        flat:flats!tenant_contracts_flat_id_fkey(
          id,
          number,
          bhk,
          floor,
          apartment:apartments!flats_apartment_id_fkey(
            id,
            name,
            full_address
          )
        ),
        landlord:user_profiles!tenant_contracts_landlord_id_fkey(
          id,
          full_name,
          email,
          phone_number
        )
      `)
      .eq('id', id)
      .single();

    if (error || !contract) {
      console.error('Contract fetch error:', error);
      return NextResponse.json(
        { error: 'Contract not found' },
        { status: 404 }
      );
    }

    // Check permissions
    const tenant = Array.isArray(contract.tenant) ? contract.tenant[0] : contract.tenant;
    const landlord = Array.isArray(contract.landlord) ? contract.landlord[0] : contract.landlord;
    
    if (user_type === 'tenant' && tenant?.id !== user_id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 403 }
      );
    }

    if (user_type === 'landlord' && landlord?.id !== user_id) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 403 }
      );
    }

    const flat = Array.isArray(contract.flat) ? contract.flat[0] : contract.flat;
    const apartment = flat?.apartment && (Array.isArray(flat.apartment) ? flat.apartment[0] : flat.apartment);

    console.log('Generating PDF for contract:', id);

    // Helper functions
    const formatDate = (dateString: string) => {
      return new Date(dateString).toLocaleDateString('en-IN', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    };

    const formatCurrency = (amount: number) => {
      return amount.toLocaleString('en-IN');
    };

    // Create PDF using pdf-lib
    const pdfDoc = await PDFDocument.create();
    const page = pdfDoc.addPage([595, 842]); // A4 size
    const { width, height } = page.getSize();
    
    // Embed fonts
    const boldFont = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
    const regularFont = await pdfDoc.embedFont(StandardFonts.Helvetica);
    
    let yPosition = height - 70;
    const margin = 50;
    const contentWidth = width - (margin * 2);

    // Header
    page.drawText('RESIDENTIAL RENTAL AGREEMENT', {
      x: margin,
      y: yPosition,
      size: 20,
      font: boldFont,
      color: rgb(0, 0, 0),
    });
    yPosition -= 25;

    page.drawText(`Contract ID: ${contract.id.substring(0, 8).toUpperCase()}`, {
      x: margin,
      y: yPosition,
      size: 9,
      font: regularFont,
      color: rgb(0.4, 0.4, 0.4),
    });
    yPosition -= 15;

    page.drawText(`Generated on: ${formatDate(contract.created_at)}`, {
      x: margin,
      y: yPosition,
      size: 9,
      font: regularFont,
      color: rgb(0.4, 0.4, 0.4),
    });
    yPosition -= 30;

    // Section: Parties
    page.drawText('PARTIES TO THIS AGREEMENT', {
      x: margin,
      y: yPosition,
      size: 12,
      font: boldFont,
    });
    yPosition -= 25;

    // Landlord
    page.drawText('LANDLORD:', {
      x: margin + 10,
      y: yPosition,
      size: 10,
      font: boldFont,
    });
    yPosition -= 15;

    page.drawText(`Name: ${landlord?.full_name || 'N/A'}`, {
      x: margin + 10,
      y: yPosition,
      size: 9,
      font: regularFont,
    });
    yPosition -= 12;

    page.drawText(`Email: ${landlord?.email || 'N/A'}`, {
      x: margin + 10,
      y: yPosition,
      size: 9,
      font: regularFont,
    });
    yPosition -= 12;

    page.drawText(`Phone: ${landlord?.phone_number || 'N/A'}`, {
      x: margin + 10,
      y: yPosition,
      size: 9,
      font: regularFont,
    });
    yPosition -= 25;

    // Tenant
    page.drawText('TENANT:', {
      x: margin + 10,
      y: yPosition,
      size: 10,
      font: boldFont,
    });
    yPosition -= 15;

    page.drawText(`Name: ${tenant?.full_name || 'N/A'}`, {
      x: margin + 10,
      y: yPosition,
      size: 9,
      font: regularFont,
    });
    yPosition -= 12;

    page.drawText(`Email: ${tenant?.email || 'N/A'}`, {
      x: margin + 10,
      y: yPosition,
      size: 9,
      font: regularFont,
    });
    yPosition -= 12;

    page.drawText(`Phone: ${tenant?.phone_number || 'N/A'}`, {
      x: margin + 10,
      y: yPosition,
      size: 9,
      font: regularFont,
    });
    yPosition -= 30;

    // Property Details
    page.drawText('PROPERTY DETAILS', {
      x: margin,
      y: yPosition,
      size: 12,
      font: boldFont,
    });
    yPosition -= 20;

    const propertyDetails = [
      `Flat Number: ${flat?.number || 'N/A'}`,
      `BHK: ${flat?.bhk || 'N/A'} BHK`,
      `Floor: ${flat?.floor || 'N/A'}`,
      `Apartment Name: ${apartment?.name || 'N/A'}`,
      `Address: ${apartment?.full_address || 'N/A'}`,
    ];

    propertyDetails.forEach(detail => {
      page.drawText(detail, {
        x: margin + 10,
        y: yPosition,
        size: 9,
        font: regularFont,
      });
      yPosition -= 12;
    });
    yPosition -= 18;

    // Contract Terms
    page.drawText('CONTRACT TERMS', {
      x: margin,
      y: yPosition,
      size: 12,
      font: boldFont,
    });
    yPosition -= 20;

    const contractTerms = [
      `Period: ${formatDate(contract.contract_start_date)} to ${formatDate(contract.contract_end_date)}`,
      `Monthly Rent: Rs. ${formatCurrency(contract.rent_amount)}`,
      `Advance: Rs. ${formatCurrency(contract.advance_received)}`,
      `Security Deposit: Rs. ${formatCurrency(contract.security_deposit)}`,
    ];

    if (contract.rent_increment_percentage > 0) {
      contractTerms.push(`Rent Increment: ${contract.rent_increment_percentage}%`);
    }

    contractTerms.forEach(term => {
      page.drawText(term, {
        x: margin + 10,
        y: yPosition,
        size: 9,
        font: regularFont,
      });
      yPosition -= 12;
    });
    yPosition -= 18;

    // Terms and Conditions
    page.drawText('TERMS AND CONDITIONS', {
      x: margin,
      y: yPosition,
      size: 12,
      font: boldFont,
    });
    yPosition -= 20;

    const terms = [
      `1. Tenant pays Rs. ${formatCurrency(contract.rent_amount)} monthly rent on or before due date.`,
      '2. Tenant maintains property and no structural changes without consent.',
      `3. Security deposit Rs. ${formatCurrency(contract.security_deposit)} refunded after inspection.`,
      '4. Damages beyond wear and tear deducted from security deposit.',
      '5. No subletting without landlord written consent.',
      '6. Property used for residential purposes only.',
      '7. Landlord may inspect with prior notice.',
      '8. Both parties abide by agreement and local laws.',
      '9. Disputes resolved amicably, else local court jurisdiction.',
      `10. Agreement effective ${formatDate(contract.contract_start_date)} to ${formatDate(contract.contract_end_date)}.`,
    ];

    terms.forEach(term => {
      if (yPosition < 100) {
        // Add new page if needed
        const newPage = pdfDoc.addPage([595, 842]);
        yPosition = height - 70;
        terms.forEach(t => {
          newPage.drawText(t, {
            x: margin + 10,
            y: yPosition,
            size: 8,
            font: regularFont,
            maxWidth: contentWidth - 20,
          });
          yPosition -= 10;
        });
        return;
      }

      page.drawText(term, {
        x: margin + 10,
        y: yPosition,
        size: 8,
        font: regularFont,
        maxWidth: contentWidth - 20,
      });
      yPosition -= 10;
    });

    yPosition -= 30;

    // Signatures
    if (yPosition < 100) {
      yPosition = 100;
    }

    page.drawText('LANDLORD SIGNATURE', {
      x: margin,
      y: yPosition,
      size: 9,
      font: boldFont,
    });

    page.drawText('TENANT SIGNATURE', {
      x: margin + 300,
      y: yPosition,
      size: 9,
      font: boldFont,
    });
    yPosition -= 40;

    page.drawText('_________________________', {
      x: margin,
      y: yPosition,
      size: 9,
      font: regularFont,
    });

    page.drawText('_________________________', {
      x: margin + 300,
      y: yPosition,
      size: 9,
      font: regularFont,
    });
    yPosition -= 15;

    page.drawText(landlord?.full_name || 'N/A', {
      x: margin,
      y: yPosition,
      size: 9,
      font: regularFont,
    });

    page.drawText(tenant?.full_name || 'N/A', {
      x: margin + 300,
      y: yPosition,
      size: 9,
      font: regularFont,
    });

    // Footer
    page.drawText('This document is computer-generated and legally binding upon signature.', {
      x: margin,
      y: 50,
      size: 7,
      font: regularFont,
      color: rgb(0.5, 0.5, 0.5),
    });

    page.drawText(`Generated on ${formatDate(contract.created_at)} | Contract ID: ${contract.id.substring(0, 8).toUpperCase()}`, {
      x: margin,
      y: 35,
      size: 7,
      font: regularFont,
      color: rgb(0.5, 0.5, 0.5),
    });

    // Save PDF
    const pdfBytes = await pdfDoc.save();

    console.log('PDF generated successfully, size:', pdfBytes.length, 'bytes');

    const filename = `Contract_${contract.id.substring(0, 8)}_${flat?.number || 'contract'}.pdf`;

    // Convert to Buffer for NextResponse
    const pdfBuffer = Buffer.from(pdfBytes);

    // Return PDF
    return new NextResponse(pdfBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length': pdfBuffer.length.toString(),
      },
    });

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const errorStack = error instanceof Error ? error.stack : String(error);
    console.error('PDF generation error:', {
      message: errorMessage,
      stack: errorStack,
      name: error instanceof Error ? error.name : 'Unknown',
      contractId: id
    });
    
    return NextResponse.json(
      { 
        error: 'Failed to generate PDF',
        details: errorMessage,
      },
      { status: 500 }
    );
  }
}
