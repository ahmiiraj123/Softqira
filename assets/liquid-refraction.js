/* Compatibility for clients that still call the old optics refresh hook.
   The curved optical artwork is already in render-blocking CSS. Nothing
   here paints, attaches a canvas, samples a viewport or responds to scroll. */
(function(){
 'use strict';
 window.SoftqiraRefraction={
  refresh(){},
  getStats(){return {mode:'permanent',painted:!!getComputedStyle(document.body).getPropertyValue('--sq-lens-chrome').trim()}}
 };
})();
