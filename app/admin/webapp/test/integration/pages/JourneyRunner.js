sap.ui.define([
    "sap/fe/test/JourneyRunner",
	"imposter/lab/admin/test/integration/pages/List",
	"imposter/lab/admin/test/integration/pages/ObjectPage",
	"imposter/lab/admin/test/integration/pages/ServicesObjectPage"
], function (JourneyRunner, List, ObjectPage, ServicesObjectPage) {
    'use strict';

    var runner = new JourneyRunner({
        launchUrl: sap.ui.require.toUrl('imposter/lab/admin') + '/test/flpSandbox.html#imposterlabadmin-tile',
        pages: {
			onTheList: List,
			onTheObjectPage: ObjectPage,
			onTheServicesObjectPage: ServicesObjectPage
        },
        async: true
    });

    return runner;
});

