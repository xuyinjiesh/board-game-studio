// Reserve the rotated bounding box so sideways cards fit the dialog as well
// as upright cards. The artwork keeps the object's actual table direction.
export function cardInspectionLayout(w,h,rotation=0){
  const angle=Number.isFinite(rotation)?((rotation%360)+360)%360:0;
  const radians=angle*Math.PI/180,c=Math.abs(Math.cos(radians)),s=Math.abs(Math.sin(radians));
  const width=w*c+h*s,height=w*s+h*c;
  return {angle,ratio:width/height,artWidth:100*w/width,artHeight:100*h/height};
}
