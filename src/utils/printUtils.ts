export const printHtmlContent = (htmlContent: string) => {
  const printContent = `
    <!DOCTYPE html>
    <html lang="ar" dir="rtl">
      <head>
        <meta charset="utf-8">
        <title>طباعة الروشتة</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;900&display=swap');
          body {
            font-family: 'Cairo', sans-serif;
            margin: 0;
            padding: 0;
            background: white;
            color: black;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          @media print {
            @page {
              size: 17cm 24.5cm;
              margin: 0;
            }
          }
        </style>
      </head>
      <body>
        ${htmlContent}
      </body>
    </html>
  `;

  // 1. Try to open a new popup window
  try {
    const printWindow = window.open('', '_blank', 'width=800,height=600');
    if (printWindow) {
      printWindow.document.open();
      printWindow.document.write(printContent);
      printWindow.document.close();
      
      // Wait for resources to load (like fonts)
      setTimeout(() => {
        printWindow.focus();
        printWindow.print();
        // Optional: close after print
        // printWindow.close();
      }, 500);
      return;
    }
  } catch (e) {
    console.warn("Popup blocked or failed", e);
  }

  // 2. Fallback to iframe if window.open was blocked
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '-10000px';
  iframe.style.bottom = '-10000px';
  iframe.style.width = '100px';
  iframe.style.height = '100px';
  iframe.style.border = '0';
  iframe.style.zIndex = '-1';
  document.body.appendChild(iframe);

  const printDocument = iframe.contentWindow?.document;
  if (printDocument) {
    printDocument.open();
    printDocument.write(printContent);
    printDocument.close();

    setTimeout(() => {
      try {
        if (iframe.contentWindow) {
          iframe.contentWindow.focus();
          iframe.contentWindow.print();
        }
      } catch (e) {
        console.error("Iframe print error:", e);
        alert("متصفحك يمنع الطباعة مباشرة. يرجى السماح بالنوافذ المنبثقة (Pop-ups) أو فتح التطبيق في نافذة جديدة.");
      } finally {
        setTimeout(() => {
          if (document.body.contains(iframe)) {
            document.body.removeChild(iframe);
          }
        }, 2000);
      }
    }, 500);
  }
};

