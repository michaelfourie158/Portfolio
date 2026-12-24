import glob
F={'t20':['t20s_male']+[f[3:-4] for f in glob.glob('mu_l_*.pkl')],'odi':['odis_male'],'tests':['tests_male']}
