//! AppKit logical-point geometry. Never multiply global display origins by backing scale.
#[derive(Clone, Copy, Debug, PartialEq)]
pub(crate) struct Rect { pub x: f64, pub y: f64, pub w: f64, pub h: f64 }
impl Rect {
    fn overlap(self, other: Self) -> f64 {
        ((self.x+self.w).min(other.x+other.w)-self.x.max(other.x)).max(0.) *
        ((self.y+self.h).min(other.y+other.h)-self.y.max(other.y)).max(0.)
    }
    fn distance_to(self, other: Self) -> f64 {
        let x=self.x+self.w/2.;let y=self.y+self.h/2.;
        let dx=(other.x-x).max(0.).max(x-other.x-other.w);
        let dy=(other.y-y).max(0.).max(y-other.y-other.h);
        dx*dx+dy*dy
    }
}

/// Prefer the display containing most of the actual pet stage; nearest display if off-screen.
pub(crate) fn screen_for_pet(pet: Rect, screens: &[Rect]) -> Option<usize> {
    screens.iter().enumerate().max_by(|(_,a),(_,b)| {
        pet.overlap(**a).total_cmp(&pet.overlap(**b))
            .then_with(|| pet.distance_to(**b).total_cmp(&pet.distance_to(**a)))
    }).map(|(i,_)|i)
}

/// Left, right, above, then a clamped fallback, in Y-up AppKit points.
pub(crate) fn menu_frame(pet: Rect, work: Rect) -> Rect {
    let pad=10.;let gap=10.;
    let w=298_f64.min((work.w-2.*pad).max(1.));
    let h=(work.h-24.).clamp(360.,608.).min((work.h-2.*pad).max(1.));
    let min_x=work.x+pad;let max_x=(work.x+work.w-w-pad).max(min_x);
    let min_y=work.y+pad;let max_y=(work.y+work.h-h-pad).max(min_y);
    let left=pet.x-gap-min_x;let right=work.x+work.w-pad-pet.x-pet.w-gap;
    let mut y=pet.y;
    let x=if left>=w {pet.x-w-gap} else if right>=w {pet.x+pet.w+gap}
      else if work.y+work.h-pad-pet.y-pet.h-gap>=h {
        y=pet.y+pet.h+gap;pet.x+(pet.w-w)/2.
      } else if left>=right {min_x} else {max_x};
    Rect{x:x.clamp(min_x,max_x),y:y.clamp(min_y,max_y),w,h}
}

#[cfg(test)]
mod tests {
    use super::*;
    fn rect(x:f64,y:f64,w:f64,h:f64)->Rect{Rect{x,y,w,h}}
    fn contained(r:Rect,work:Rect){assert!(r.x>=work.x && r.y>=work.y && r.x+r.w<=work.x+work.w && r.y+r.h<=work.y+work.h);}
    #[test]
    fn actual_retina_main_and_1x_right_monitor_keep_panel_on_secondary() {
        let screens=[rect(0.,0.,1710.,1107.),rect(1710.,0.,1920.,1080.)];
        for x in [1710.,1720.,1900.,3300.,3500.] {
            let pet=rect(x,30.,202.,211.);let i=screen_for_pet(pet,&screens).unwrap();assert_eq!(i,1);
            let m=menu_frame(pet,screens[i]);contained(m,screens[i]);assert!(m.x>=1720.);
        }
    }
    #[test]
    fn negative_origins_vertical_stacks_and_work_area_docks_are_respected() {
        let screens=[rect(0.,0.,1710.,1107.),rect(-1920.,-180.,1920.,1080.),rect(0.,1107.,1440.,900.)];
        for (pet,i,work) in [
          (rect(-1900.,-160.,240.,250.),1,rect(-1870.,-180.,1870.,1050.)),
          (rect(1300.,1800.,200.,250.),2,rect(0.,1107.,1440.,866.)),
          (rect(1500.,90.,200.,250.),0,rect(0.,90.,1710.,983.))] {
            assert_eq!(screen_for_pet(pet,&screens),Some(i));contained(menu_frame(pet,work),work);
        }
    }
    #[test]
    fn pet_stage_overlap_and_nearest_screen_override_a_stale_primary_monitor() {
        let screens=[rect(0.,0.,1710.,1107.),rect(1710.,0.,1920.,1080.)];
        assert_eq!(screen_for_pet(rect(1650.,0.,240.,250.),&screens),Some(1));
        assert_eq!(screen_for_pet(rect(3700.,0.,240.,250.),&screens),Some(1));
        assert_eq!(screen_for_pet(rect(0.,0.,1.,1.),&[]),None);
    }
    #[test]
    fn narrow_displays_place_above_and_short_displays_reduce_height() {
        let work=rect(-500.,-100.,500.,1000.);let pet=rect(-400.,-80.,240.,200.);
        let m=menu_frame(pet,work);contained(m,work);assert!(m.y>=pet.y+pet.h);
        let work=rect(1710.,0.,300.,300.);contained(menu_frame(rect(1800.,0.,200.,200.),work),work);
    }
}
