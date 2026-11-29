#include "shell_hole_fallback.hpp"
#include <BinTools.hxx>
#include <BRep_Builder.hxx>
#include <BRepAdaptor_Surface.hxx>
#include <BRepGProp.hxx>
#include <GProp_GProps.hxx>
#include <Bnd_Box.hxx>
#include <BRepBndLib.hxx>
#include <BRepCheck_Analyzer.hxx>
#include <BRepOffsetAPI_MakeThickSolid.hxx>
#include <TopExp_Explorer.hxx>
#include <TopoDS.hxx>
#include <cstdio>
int main(int argc, char** argv) {
  TopoDS_Shape body; BinTools::Read(body, argv[1]);
  Bnd_Box bb; BRepBndLib::Add(body, bb); double x0,y0,z0,x1,y1,z1; bb.Get(x0,y0,z0,x1,y1,z1);
  printf("bbox z %.3f..%.3f\n", z0, z1);
  TopoDS_Face best; double bestA=0;
  for (TopExp_Explorer e(body, TopAbs_FACE); e.More(); e.Next()) {
    TopoDS_Face f=TopoDS::Face(e.Current()); BRepAdaptor_Surface s(f);
    if (s.GetType()!=GeomAbs_Plane) continue;
    gp_Pln p=s.Plane(); if (std::fabs(p.Location().Z()-z0)>1e-3 && std::fabs(std::fabs(p.Axis().Direction().Z())-1)<1e-6) {}
    GProp_GProps g; BRepGProp::SurfaceProperties(f,g); gp_Pnt c=g.CentreOfMass();
    if (std::fabs(c.Z()-z0)<1e-3 && g.Mass()>bestA){bestA=g.Mass();best=f;}
  }
  printf("closing area %.1f\n", bestA);
  TopTools_ListOfShape cl; cl.Append(best);
  BRepOffsetAPI_MakeThickSolid mts; mts.MakeThickSolidByJoin(body, cl, -2.0, 1e-6); mts.Build();
  printf("byjoin done=%d valid=%d\n", (int)mts.IsDone(), mts.IsDone() ? (int)BRepCheck_Analyzer(mts.Shape()).IsValid() : -1);
  TopoDS_Shape alt = shell_with_hole_tubes(body, cl, -2.0, 1e-6);
  printf("fallback null=%d\n", (int)alt.IsNull());
}
