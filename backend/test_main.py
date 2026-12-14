import unittest

import main


class GreenTrackBackendTests(unittest.TestCase):
    def test_emissions_calculation(self):
        emissions = main.calculate_emissions(100.0, 50.0)
        self.assertEqual(emissions["electricity_emissions_kg"], 20.2)
        self.assertEqual(emissions["fuel_emissions_kg"], 10.1)
        self.assertEqual(emissions["total_emissions_kg"], 30.3)

    def test_energy_per_tonne_zero_and_missing(self):
        self.assertIsNone(main.energy_per_tonne(500.0, None))
        self.assertIsNone(main.energy_per_tonne(500.0, 0))
        self.assertEqual(main.energy_per_tonne(500.0, 25), 20.0)

    def test_overview_returns_available_data(self):
        overview = main.overview()
        self.assertEqual(overview["data_status"], "simulated_sample")
        self.assertGreater(overview["total_energy_consumption_kwh"], 0)
        self.assertIsNone(overview["production_output_tonnes"])
        self.assertIsNone(overview["energy_per_tonne_kwh"])

    def test_overview_zero_production_is_unavailable(self):
        overview = main.overview(production_tonnes=0)
        self.assertIsNone(overview["production_output_tonnes"])
        self.assertIsNone(overview["energy_per_tonne_kwh"])
        self.assertIn("greater than zero", overview["production_status"])

    def test_forecast_has_metrics_and_saved_models(self):
        forecast = main.forecast()
        self.assertIn("linear_regression", forecast)
        self.assertIn("random_forest", forecast)
        self.assertIn("dummy_baseline", forecast)
        self.assertEqual(forecast["status"], "experimental")
        self.assertGreater(forecast["split"]["test_rows"], 0)
        prediction = main.predict(main.ForecastRequest(horizon=3))
        self.assertEqual(prediction["horizon_steps"], 3)
        self.assertEqual(len(prediction["random_forest"]), 3)

    def test_ml_unsupervised_results(self):
        anomalies = main.anomalies()
        clusters = main.clusters()
        self.assertGreater(anomalies["normal_count"], 0)
        self.assertGreaterEqual(anomalies["anomaly_count"], 0)
        self.assertGreaterEqual(clusters["cluster_count"], 2)


if __name__ == "__main__":
    unittest.main()
