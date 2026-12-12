declare module 'pdfmake/build/fonts/Roboto' {
  const fontContainer: {
    vfs: Record<string, { data: string; encoding: string } | string>;
    fonts: Record<
      string,
      {
        normal: string;
        bold: string;
        italics: string;
        bolditalics: string;
      }
    >;
  };
  export default fontContainer;
}
